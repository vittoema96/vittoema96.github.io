import { getCharacterItemData } from '@/features/character/calculations/equipment.ts';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useTranslation } from 'react-i18next';
import { BodyPart } from '@/features/item/types.ts';
import { Character, CharacterItem } from '@/features/character/model/types.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';
import { RollerType, usePopup } from '@/app/shell/PopupContext.tsx';
import useDice from '@/app/dice/useDice.ts';
import { D20Dice } from '@/app/dice/dice.tsx';
import CostStrip from '@/app/dice/CostStrip.tsx';
import HitLocationPicker from '@/app/dice/HitLocationPicker.tsx';
import RollOption from '@/app/dice/RollOption.tsx';
import {
    isCharacterSpecial,
    SPECIAL,
    SpecialMap,
    SpecialType,
} from '@/features/character/model/special.ts';
import {
    CompanionSkillType,
    getSpecialFromSkillCompanion,
    isCompanionSkill,
    isCreatureSpecialty,
} from '@/features/character/model/companion.ts';
import {
    getSpecialFromSkill,
    isCharacterSkill,
    SkillType,
} from '@/features/character/model/skills.ts';
import { isType } from '@/features/item/utils.ts';
import {
    getWeaponAmmoCount,
    getWeaponAmmoPerShot,
} from '@/features/character/calculations/inventory.ts';
import { consumeAmmo } from '@/features/character/save/inventoryOps.ts';

import { TraitId } from '@/features/character/feats/traits.ts';
import {
    COMPANION_SPECIAL,
    CompanionSpecialType,
    isCompanionSpecial,
} from '@/features/character/model/companion.ts';
import {
    getRollSpecial,
    getFreeRerollSources,
    getRollComplicationModifiers,
    getRollConditions,
    getHitLocationDifficulty,
} from '@/features/character/feats/rules.ts';
import type { RollConditionId } from '@/features/character/feats/types.ts';
import { compareRollOptions, type RollOptions } from '@/features/character/feats/rollOptions.ts';
import { capitalize } from '@/shared/utils/strings.ts';
import { MYSTERIOUS_STRANGER } from '@/features/character/feats/perks/perkMysteriousStranger.ts';
import { CompanionData } from '@/features/character/model/companion.ts';
import { SoundManager } from '@/services/SoundManager.ts';
import { useGroupAp } from '@/app/party/groupAp.tsx';

// Discriminated union — built from actual domain types, no invented duplicates.
interface PlayerRollerStats extends Pick<
    Character,
    | 'special'
    | 'skills'
    | 'specialties'
    | 'traits'
    | 'currentLuck'
    | 'currentHp'
    | 'companion'
    | 'items'
> {
    kind: 'player';
}
interface CompanionRollerStats extends Pick<
    CompanionData,
    'special' | 'skills' | 'currentHp' | 'items'
> {
    kind: 'companion';
}
interface StrangerRollerStats {
    kind: 'stranger';
    special: SpecialMap;
    skills: Record<SkillType, number>;
    specialties: SkillType[];
    traits: TraitId[];
    items: CharacterItem[];
}
type RollerStats = PlayerRollerStats | CompanionRollerStats | StrangerRollerStats;

export interface D20PopupProps {
    skillId: SkillType | CompanionSkillType;
    specialOverride?: SpecialType;
    roller?: RollerType;
    usingItem?: CharacterItem | undefined;
    /** Starting difficulty, when the caller knows it. The player can always change it. */
    difficulty?: number | undefined;
    /** Lowest die that is a complication, when the caller widens the range (20 by default). */
    complicationFrom?: number | undefined;
    /** Told the outcome after the roll and after every reroll or difficulty change. */
    onResult?: ((result: D20RollResult) => void) | undefined;
    onClose: () => void;
}

export type D20RollResult = {
    success: boolean;
    apGained: number;
    successes: number;
    complications: number;
};

const MAX_DIFFICULTY = 10;
/** Lowest d20 result that can be a complication: the 16-20 range (5) is the widest. */
const MIN_COMPLICATION_VALUE = 16;

function D20Popup({
    skillId,
    specialOverride,
    usingItem,
    roller,
    difficulty: initialDifficulty,
    complicationFrom = 20,
    onResult,
    onClose,
}: Readonly<D20PopupProps>) {
    const { t } = useTranslation();
    const { showD6Popup, showAlert } = usePopup();
    const { character, updateCharacter } = useCharacter();
    const groupAp = useGroupAp();

    // Get weapon data with mods applied
    const itemData = usingItem ? getCharacterItemData(usingItem, character) : undefined;

    // Centralized feat pipeline for SPECIAL modifiers (perks/traits/context-aware)
    // TODO when fixing companions review this part (check not sufficient for humanoid companions)
    const specialModifierContext = {
        ...(isCharacterSkill(skillId) ? { skillId } : {}),
        ...(isType(itemData, 'weapon') ? { usingItem: itemData } : {}),
    } as const;
    const effectiveSpecial = getRollSpecial(character, specialModifierContext);

    const weaponData = isType(itemData, 'weapon') ? itemData : undefined;

    const currentLuck = character.currentLuck;
    const isCompanion = roller === 'companion';
    const isMysteriousStranger = roller === 'mysteriousStranger';

    // Build discriminated roller stats from real typed objects — no 'as'
    const rollerStats: RollerStats = (() => {
        if (isCompanion && character.companion) {
            const stats: CompanionRollerStats = { kind: 'companion', ...character.companion };
            return stats;
        }
        if (isMysteriousStranger) {
            const stats: StrangerRollerStats = { kind: 'stranger', ...MYSTERIOUS_STRANGER };
            return stats;
        }
        const stats: PlayerRollerStats = {
            kind: 'player',
            ...character,
            special: effectiveSpecial,
        };
        return stats;
    })();

    // Traits are only available on player / stranger rollers — use the roller's own traits, not always the player's
    const rollerTraits: TraitId[] = rollerStats.kind !== 'companion' ? rollerStats.traits : [];

    // State
    const [isUsingLuck, setIsUsingLuck] = useState(false);
    const [isAiming, setIsAiming] = useState(false);
    const [isSneakAttacking, setIsSneakAttacking] = useState(false);
    const [conditions, setConditions] = useState<RollConditionId[]>([]);
    const [hasRolled, setHasRolled] = useState(false);
    // Optional: without a difficulty the popup only counts successes.
    const [difficulty, setDifficulty] = useState<number | null>(initialDifficulty ?? null);

    // The hit location chosen before the attack, locked after rolling. Null: it is rolled.
    const [hitLocation, setHitLocation] = useState<BodyPart | null>(null);

    let diceNumber: number;
    if (isMysteriousStranger) {
        diceNumber = 3;
    } else if (isCompanion) {
        diceNumber = 2;
    } else {
        diceNumber = 5;
    }

    const [diceValues, setDiceValues, diceActive, setDiceActive, diceRerolled, setDiceRerolled] =
        useDice(diceNumber, roller ? diceNumber : 2, roller ? diceNumber : 0);

    const [initialApCost, setInitialApCost] = useState(0);
    // Part of that cost the pool could not pay, given to the GM (Daring Nature)
    const [initialApToGm, setInitialApToGm] = useState(0);

    // Derive default specials without 'as' — use existing type guards
    const defaultPlayerSpecial: SpecialType =
        specialOverride ?? (isCharacterSkill(skillId) ? getSpecialFromSkill(skillId) : 'strength');
    const defaultCompanionSpecial: CompanionSpecialType = isCompanionSkill(skillId)
        ? getSpecialFromSkillCompanion(skillId)
        : 'body';

    const [selectedSpecial, setSelectedSpecial] = useState<SpecialType | CompanionSpecialType>(
        isCompanion ? defaultCompanionSpecial : defaultPlayerSpecial,
    );
    // 'luck' is itself a SpecialType, so the union stays SpecialType | CompanionSpecialType
    const activeSpecialId: SpecialType | CompanionSpecialType = isUsingLuck
        ? 'luck'
        : selectedSpecial;
    // Asked by perks and traits, which the companion and the Stranger do not use
    const offeredConditions =
        !roller && isCharacterSkill(skillId)
            ? getRollConditions(character, {
                  itemData: weaponData,
                  skillId,
                  ...(isCharacterSpecial(activeSpecialId) ? { special: activeSpecialId } : {}),
              })
            : [];
    const encumbranceTest =
        !roller && (activeSpecialId === 'strength' || activeSpecialId === 'agility')
            ? character.encumbrance
            : null;

    // Narrow to the correct record type via type guards — no 'as' required
    let specialValue: number;
    let skillValue: number;
    let hasSpecialty = false;

    if (rollerStats.kind === 'companion') {
        const cSpecial = isCompanionSpecial(activeSpecialId) ? activeSpecialId : 'body';
        const cSkill = isCompanionSkill(skillId) ? skillId : 'guns';
        specialValue = rollerStats.special[cSpecial];
        skillValue = rollerStats.skills[cSkill];
        hasSpecialty = isCreatureSpecialty(cSkill);
    } else {
        const pSpecial = isCharacterSpecial(activeSpecialId) ? activeSpecialId : 'strength';
        const pSkill = isCharacterSkill(skillId) ? skillId : 'smallGuns';
        specialValue = rollerStats.special[pSpecial];
        skillValue = rollerStats.skills[pSkill];
        if (isCharacterSkill(skillId)) {
            hasSpecialty = rollerStats.specialties.includes(skillId);
        }
    }

    const targetNumber = skillValue + specialValue;
    const criticalValue = hasSpecialty ? Math.max(skillValue, 1) : 1;

    let baseComplication = complicationFrom;
    if (isType(itemData, 'weapon')) {
        if (itemData.QUALITIES.includes('qualityUnreliable')) {
            baseComplication -= 1;
        }
        if (isSneakAttacking && itemData.QUALITIES.includes('qualitySpecialNoisy')) {
            baseComplication -= 1;
        }
    }
    // Every increase of the complication range adds up, to the widest one of the Corebook table
    const complicationModifiers = getRollComplicationModifiers(character, {
        ...(isType(itemData, 'weapon') ? { itemData } : {}),
        ...(isCharacterSkill(skillId) ? { skillId } : {}),
        traits: rollerTraits,
    });
    const complicationValue = Math.max(
        MIN_COMPLICATION_VALUE,
        baseComplication + complicationModifiers.thresholdDelta,
    );

    // The shot itself, hit or miss (10 for a Gatling). Extra shots are paid with the damage roll.
    const ammoPerShot = !roller && isType(itemData, 'weapon') ? getWeaponAmmoPerShot(itemData) : 0;
    const ammoCount =
        usingItem && isType(itemData, 'weapon')
            ? getWeaponAmmoCount(itemData, character, usingItem)
            : 0;
    const ammoCost = hasRolled ? 0 : ammoPerShot;

    // AP Cost calculation — relevant only for roller = undefined
    const getApCost = () => {
        const activeDiceCount = diceActive.filter(Boolean).length;
        switch (activeDiceCount) {
            case 5:
                return 6;
            case 4:
                return 3;
            case 3:
                return 1;
            default:
                return 0;
        }
    };

    // Free re-rolls of this roll: Aim and feats (Cautious/Daring Nature, Center of Mass…)
    const freeRerollSources = useMemo(() => {
        if (roller || !hasRolled) {
            return [];
        }
        const sources = isAiming ? [{ id: 'actionAim', count: 1 }] : [];
        if (isType(itemData, 'apparel')) {
            return sources;
        }
        return [
            ...sources,
            ...getFreeRerollSources(character, isType(itemData, 'weapon') ? itemData : undefined, {
                bought: diceValues.filter(v => v !== '?').length - 2,
                apFromPool: initialApCost - initialApToGm,
                apToGm: initialApToGm,
                isAiming,
                ...(isCharacterSkill(skillId) ? { skillId } : {}),
                // Only the player gets here (no roller), so the SPECIAL is a character one
                special: activeSpecialId as SpecialType,
                conditions,
                ...(hitLocation ? { hitLocation } : {}),
            }),
        ];
    }, [
        roller,
        hasRolled,
        isAiming,
        itemData,
        character,
        diceValues,
        conditions,
        hitLocation,
        initialApCost,
        initialApToGm,
        skillId,
        activeSpecialId,
    ]);
    const totalFreeRerolls = freeRerollSources.reduce((total, source) => total + source.count, 0);

    const luckCost = useMemo(() => {
        if (roller) {
            if (isMysteriousStranger && !hasRolled) {
                return 1;
            }
            return 0;
        }
        if (hasRolled) {
            const rerollingCount = diceActive.filter(Boolean).length;
            const rerolledCount = diceRerolled.filter(Boolean).length;

            let cost = rerollingCount;
            let discount = totalFreeRerolls;
            discount -= Math.min(discount, rerolledCount);
            cost -= discount;

            return Math.max(0, cost);
        }
        return isUsingLuck ? 1 : 0;
    }, [
        roller,
        hasRolled,
        isUsingLuck,
        isMysteriousStranger,
        diceActive,
        diceRerolled,
        totalFreeRerolls,
    ]);

    // The options before the roll. Each one shows what it gives next to the others as they are.
    const rollOptions: RollOptions = {
        isAiming,
        isSneakAttack: isSneakAttacking,
        conditions,
        hitLocation: hitLocation ?? undefined,
    };
    const describeOption = (off: Partial<RollOptions>, on: Partial<RollOptions>) =>
        compareRollOptions(
            character,
            {
                ...(isCharacterSkill(skillId) ? { skillId } : {}),
                ...(isCharacterSpecial(activeSpecialId) ? { special: activeSpecialId } : {}),
                ...(usingItem && weaponData
                    ? { weapon: { item: usingItem, itemData: weaponData } }
                    : {}),
            },
            { ...rollOptions, ...off },
            { ...rollOptions, ...on },
        );
    // The conditions that depend on the Aim have their own rows: not counted twice
    const withoutAimConditions = conditions.filter(
        id => !offeredConditions.find(c => c.id === id)?.requiresAim,
    );
    // Its difficulty is already written beside the total, right above
    const locationEffect = {
        ...describeOption({ hitLocation: undefined }, {}),
        difficulty: 0,
    };
    const locationDifficulty =
        weaponData && !roller ? getHitLocationDifficulty(character, weaponData, rollOptions) : 0;
    const totalDifficulty = difficulty === null ? null : difficulty + locationDifficulty;

    // Free re-rolls not used yet, shown under the dice after the roll
    const freeRerollsLeft = Math.max(0, totalFreeRerolls - diceRerolled.filter(Boolean).length);

    // Success calculation
    const autoFail = !!encumbranceTest?.strengthAgilityTestsFail;
    const successCount = (() => {
        if (!hasRolled || autoFail) {
            return 0;
        }
        let successes = 0;
        diceValues.forEach(value => {
            if (value === '?') {
                return;
            }
            if (value <= targetNumber) {
                successes++;
            }
            if (value <= criticalValue) {
                successes++;
            }
        });
        return successes;
    })();
    const isSuccess =
        hasRolled && totalDifficulty !== null && !autoFail && successCount >= totalDifficulty;
    // Successes above the difficulty become AP for the group, on the player's own tests only
    // (not a companion's or the Mysterious Stranger's)
    const apGained = isSuccess && !roller ? successCount - totalDifficulty! : 0;

    const onResultRef = useRef(onResult);
    onResultRef.current = onResult;
    const complicationCount = hasRolled
        ? diceValues.filter(value => value !== '?' && value >= complicationValue).length
        : 0;
    useEffect(() => {
        if (hasRolled) {
            onResultRef.current?.({
                success: isSuccess,
                apGained,
                successes: successCount,
                complications: complicationCount,
            });
        }
    }, [hasRolled, isSuccess, apGained, successCount, complicationCount]);

    // AP gained are added when the popup closes or opens the damage roll. Rerolls and difficulty
    // changes after that add or remove only the difference.
    const [appliedApGain, setAppliedApGain] = useState(0);
    const pendingApGain = apGained - appliedApGain;
    const settleApGain = () => {
        if (pendingApGain > 0) {
            groupAp.gain(pendingApGain);
        } else if (pendingApGain < 0) {
            groupAp.spend(-pendingApGain);
        }
        setAppliedApGain(apGained);
    };

    const getDiceLabel = (index: number) => {
        const value = diceValues[index]!;
        if (!hasRolled) {
            // Price of each die bought with AP: 1, 2, 3 (6 in all)
            return !roller && index >= 2 ? `${index - 1} ${t('ap')}` : '';
        }
        if (diceActive[index]) {
            return '↻';
        }
        if (value === '?' || autoFail) {
            return '';
        }
        if (value <= criticalValue) {
            return '✓✓';
        }
        return value <= targetNumber ? '✓' : '';
    };

    const handleDiceClick = (index: number) => {
        if (roller || (hasRolled && (diceValues[index] === '?' || diceRerolled[index]))) {
            return;
        }
        setDiceActive(prev => {
            const newActive = [...prev];
            if (hasRolled) {
                newActive[index] = !prev[index];
            } else {
                const willBeActive = !prev[index];
                for (let i = 0; i < newActive.length; i++) {
                    const alwaysActive = i <= 1;
                    if (i < index) {
                        newActive[i] = true;
                    } else if (i === index) {
                        newActive[i] = alwaysActive || willBeActive;
                    } else {
                        newActive[i] = alwaysActive;
                    }
                }
            }
            return newActive;
        });
    };

    // A second click before the re-render would roll again on the old state (and pay twice)
    const rollPendingRef = useRef(false);
    useEffect(() => {
        rollPendingRef.current = false;
    }, [diceValues]);

    const handleRoll = () => {
        if ((roller && hasRolled) || rollPendingRef.current) {
            return;
        }
        const activeDiceCount = diceActive.filter(Boolean).length;
        if (activeDiceCount === 0) {
            showAlert(t('selectDiceAlert'));
            return;
        }
        if (currentLuck < luckCost) {
            showAlert(t('notEnoughLuckAlert'));
            return;
        }
        if (ammoCount < ammoCost) {
            showAlert(t('notEnoughAmmoAlert'));
            return;
        }
        rollPendingRef.current = true;

        if (!hasRolled) {
            const apCost = getApCost();
            setInitialApCost(apCost);
            const available = groupAp.available;
            setInitialApToGm(available !== null && !roller ? Math.max(0, apCost - available) : 0);
            // Dice bought with AP come out of the group pool. When it has less, the rest is
            // paid by giving AP to the GM, as the rules allow for d20s only: the pool stops at 0.
            if (!roller) {
                groupAp.spend(apCost);
            }
        }
        SoundManager.playDiceRoll(activeDiceCount);

        const newValues = [...diceValues];
        const newRerolled = [...diceRerolled];
        diceActive.forEach((isActive, index) => {
            if (isActive) {
                newValues[index] = Math.floor(Math.random() * 20) + 1;
                if (hasRolled) {
                    newRerolled[index] = true;
                }
            }
        });

        setDiceValues(newValues);
        setDiceRerolled(newRerolled);
        setHasRolled(true);
        setDiceActive(Array.from(diceActive).fill(false));

        if (luckCost > 0 || ammoCost > 0) {
            updateCharacter(prev => ({
                ...(ammoCost > 0 && usingItem && isType(itemData, 'weapon')
                    ? { items: consumeAmmo(prev, itemData, ammoCost, usingItem) }
                    : {}),
                ...(luckCost > 0
                    ? { currentLuck: Math.max(0, calculateCharacter(prev).currentLuck - luckCost) }
                    : {}),
            }));
        }
    };

    if (!skillId) {
        return null;
    }

    const isInaccurate = !!weaponData?.QUALITIES.includes('qualityInaccurate');

    function toggleAiming(checked: boolean) {
        setIsAiming(checked);
        if (!checked) {
            // Conditions of the Aim go with it
            setConditions(withoutAimConditions);
        }
    }

    function toggleCondition(id: RollConditionId, checked: boolean) {
        setConditions(prev => (checked ? [...prev, id] : prev.filter(c => c !== id)));
    }

    // After the roll only the options that were used stay, as a reminder
    const showOption = (isOn: boolean) => !hasRolled || isOn;
    const shownConditions = offeredConditions.filter(
        ({ id, requiresAim }) => (!requiresAim || isAiming) && showOption(conditions.includes(id)),
    );
    const showAttackOptions =
        !!weaponData &&
        !roller &&
        (!hasRolled || isAiming || isSneakAttacking || hitLocation !== null);

    let resultState = 'neutral';
    if (autoFail || totalDifficulty !== null) {
        resultState = isSuccess ? 'success' : 'failure';
    }

    return (
        <BasePopup
            title={skillId}
            onClose={onClose}
            beforeClose={() => {
                settleApGain();
                return true;
            }}
            footerChildren={
                <>
                    {/* Reroll button  */}
                    {(!roller || !hasRolled) && (
                        <Button
                            variant="primary"
                            grow
                            onClick={handleRoll}
                            disabled={
                                hasRolled &&
                                (diceActive.filter(Boolean).length === 0 || luckCost > currentLuck)
                            }
                        >
                            {t(hasRolled ? 'reroll' : 'roll')}
                        </Button>
                    )}

                    {/* Damage button */}
                    {itemData && (!roller || hasRolled) && (
                        <Button
                            variant="primary"
                            grow
                            onClick={() => {
                                if (!usingItem) {
                                    return;
                                }
                                settleApGain(); // damage can spend the AP this attack gained
                                const damageItem = usingItem || {
                                    id: itemData.ID,
                                    quantity: 1,
                                    equipped: false,
                                    mods: [],
                                };
                                showD6Popup({
                                    usingItem: damageItem,
                                    hasAimed: isAiming,
                                    conditions,
                                    hasSneakAttack: isSneakAttacking,
                                    roller,
                                    chosenHitLocation: hitLocation ?? undefined,
                                });
                            }}
                            /* TODO Companions SHOULD use ammo too */
                            disabled={!hasRolled}
                        >
                            {t('damage')}
                        </Button>
                    )}
                </>
            }
        >
            {/* Special selection */}
            <div className="row l-lastSmall">
                <select
                    value={isUsingLuck ? 'luck' : selectedSpecial}
                    onChange={e => {
                        const val = e.target.value;
                        if (isCharacterSpecial(val) || isCompanionSpecial(val)) {
                            setSelectedSpecial(val);
                        }
                    }}
                    disabled={hasRolled || isUsingLuck || isMysteriousStranger}
                    aria-label="Special to use?"
                >
                    {(isCharacterSkill(skillId) ? SPECIAL : COMPANION_SPECIAL).map(sv => (
                        <option key={sv} value={sv}>
                            {t(sv)}
                        </option>
                    ))}
                </select>
                {!roller && (
                    <input
                        type="checkbox"
                        className="themed-svg"
                        data-icon="luck"
                        checked={isUsingLuck}
                        onChange={e => setIsUsingLuck(e.target.checked)}
                        disabled={hasRolled}
                        aria-label="Use Luck"
                    />
                )}
            </div>

            <hr />

            <div className={'stack no-gap'}>
                <span className="h2">{t('rollTargetNumber', { value: targetNumber })}</span>
                <span className="h5">
                    {t(skillId)} {skillValue} + {t(activeSpecialId)} {specialValue}
                </span>
                {encumbranceTest && (
                    <span className="h5 text-warning">
                        {encumbranceTest.strengthAgilityTestsFail
                            ? t('encumbranceTestFailure')
                            : t('encumbranceTestPenalty', {
                                  difficulty: encumbranceTest.difficultyPenalty,
                              })}
                    </span>
                )}
                <span className="h5">
                    <span className="d20-popup__critical">
                        {t('rollCritical', { value: criticalValue })}
                    </span>
                    {' · '}
                    <span className="d20-popup__complication">
                        {t('rollComplication', { value: complicationValue })}
                    </span>
                </span>
            </div>

            <hr />

            {/* Free rerolls sit above the dice as close as the labels below them */}
            <div className="d20-popup__dice-area">
                {freeRerollsLeft > 0 && (
                    <div
                        className="d20-popup__free-rerolls"
                        title={freeRerollSources.map(source => t(source.id)).join(', ')}
                    >
                        {t('freeRerolls', { count: freeRerollsLeft })}
                    </div>
                )}
                <div className="row d20-popup__dice">
                    {diceValues.map((value, index) =>
                        // Dice not bought are hidden once the roll is made
                        hasRolled && value === '?' ? null : (
                            <div key={index} className="d20-popup__die">
                                <D20Dice
                                    value={value}
                                    displayValue={
                                        !hasRolled && !diceActive[index] ? '+' : undefined
                                    }
                                    minComplication={complicationValue}
                                    maxCritical={criticalValue}
                                    isActive={diceActive[index]!}
                                    isRerolled={diceRerolled[index]!}
                                    onClick={() => handleDiceClick(index)}
                                    biggerDie={isMysteriousStranger || isCompanion || index < 2}
                                />
                                <span className="d20-popup__die-label">{getDiceLabel(index)}</span>
                            </div>
                        ),
                    )}
                </div>
            </div>

            {/* One box for every outcome. Without a difficulty there is nothing to announce, so the
                count takes the place of the outcome. */}
            {hasRolled && (
                <div className={`roll-result roll-result--${resultState}`} role="status">
                    <div>
                        <span className="roll-result__title">
                            {resultState === 'neutral'
                                ? `${t('successes')}: ${successCount}`
                                : t(isSuccess ? 'rollSucceeded' : 'rollFailed')}
                        </span>
                        <span className="roll-result__detail">
                            {resultState === 'neutral'
                                ? t('rollNoDifficulty')
                                : `${t('successes')}: ${successCount}`}
                        </span>
                    </div>
                    {apGained > 0 && (
                        <span className="roll-result__title">
                            +{apGained} {t('ap')}
                        </span>
                    )}
                </div>
            )}

            <div className="roll-difficulty">
                <div>
                    <span>{t('difficulty')}</span>
                    {locationDifficulty > 0 && (
                        <span className="roll-difficulty__note">
                            {t('rollLocationDifficulty', { value: locationDifficulty })}
                        </span>
                    )}
                </div>
                {/* -1 stands for "no difficulty set", shown as a dash. The buttons change the GM's
                    difficulty; the number shown includes the chosen hit location. */}
                <Stepper
                    label={t('difficulty')}
                    value={difficulty ?? -1}
                    min={-1}
                    max={MAX_DIFFICULTY}
                    display={totalDifficulty ?? '–'}
                    onChange={next => setDifficulty(next < 0 ? null : next)}
                />
            </div>

            {/* Options of every attack */}
            {showAttackOptions && (
                <div className="roll-options">
                    {showOption(isAiming) && (
                        <RollOption
                            label={t('actionAim')}
                            checked={isAiming}
                            disabled={hasRolled}
                            blockedBy={isInaccurate ? t('qualityInaccurate') : undefined}
                            effect={describeOption(
                                { isAiming: false, conditions: withoutAimConditions },
                                { isAiming: true, conditions: withoutAimConditions },
                            )}
                            onChange={toggleAiming}
                        />
                    )}
                    {showOption(isSneakAttacking) && (
                        <RollOption
                            label={t('sneakAttack')}
                            checked={isSneakAttacking}
                            disabled={hasRolled}
                            effect={describeOption(
                                { isSneakAttack: false },
                                { isSneakAttack: true },
                            )}
                            onChange={setIsSneakAttacking}
                        />
                    )}
                    {showOption(hitLocation !== null) && (
                        <RollOption
                            label={t('hitLocation')}
                            checked={hitLocation !== null}
                            disabled={hasRolled}
                            note={t(hitLocation ?? 'hitLocationRandom')}
                            effect={locationEffect}
                            onChange={checked => setHitLocation(checked ? 'torso' : null)}
                        >
                            {/* After the roll the name on the right is enough */}
                            {hitLocation && !hasRolled && (
                                <HitLocationPicker value={hitLocation} onChange={setHitLocation} />
                            )}
                        </RollOption>
                    )}
                </div>
            )}

            {/* Options this character has from perks and traits: a gap sets them apart */}
            {shownConditions.length > 0 && (
                <div
                    className="roll-options"
                    role="group"
                    aria-label={t('rollConditionsFromFeats')}
                >
                    {shownConditions.map(({ id, sources }) => (
                        <RollOption
                            key={id}
                            label={t(`rollCondition${capitalize(id)}`)}
                            title={sources.map(source => t(source)).join(', ')}
                            checked={conditions.includes(id)}
                            disabled={hasRolled}
                            effect={describeOption(
                                { conditions: conditions.filter(c => c !== id) },
                                { conditions: [...conditions.filter(c => c !== id), id] },
                            )}
                            onChange={checked => toggleCondition(id, checked)}
                        />
                    ))}
                </div>
            )}

            {!isCompanion && (
                <CostStrip
                    costs={[
                        ...(ammoPerShot > 0
                            ? [{ id: 'ammo' as const, cost: ammoCost, available: ammoCount }]
                            : []),
                        ...(!roller
                            ? [
                                  {
                                      id: 'ap' as const,
                                      // Paid with the first roll: the pool already shows it
                                      cost: hasRolled ? 0 : getApCost(),
                                      available: groupAp.available,
                                      restToGm: true,
                                      gain: pendingApGain,
                                      max: groupAp.max,
                                  },
                              ]
                            : []),
                        { id: 'luck' as const, cost: luckCost, available: currentLuck },
                    ]}
                />
            )}
        </BasePopup>
    );
}

export default D20Popup;
