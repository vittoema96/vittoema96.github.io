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
    getRollToggleables,
    getAttackConditions,
} from '@/features/character/feats/rules';
import type { AttackConditionId } from '@/features/character/feats/types.ts';
import { capitalize } from '@/shared/utils/strings.ts';
import { MYSTERIOUS_STRANGER } from '@/features/character/feats/perks/perkMysteriousStranger.ts';
import { CompanionData } from '@/features/character/model/companion.ts';
import { SoundManager } from '@/services/SoundManager.ts';
import { ApCostRow, useGroupAp } from '@/app/party/groupAp.tsx';

// Discriminated union — built from actual domain types, no invented duplicates.
interface PlayerRollerStats
    extends Pick<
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
interface CompanionRollerStats
    extends Pick<CompanionData, 'special' | 'skills' | 'currentHp' | 'items'> {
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

    const rollToggleables =
        isType(itemData, 'weapon') && !roller ? getRollToggleables(character, itemData) : {};
    const attackConditionToggles =
        isType(itemData, 'weapon') && !roller ? getAttackConditions(character, itemData) : [];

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
    const [attackConditions, setAttackConditions] = useState<AttackConditionId[]>([]);
    const [hasRolled, setHasRolled] = useState(false);
    // Optional: without a difficulty the popup only counts successes.
    const [difficulty, setDifficulty] = useState<number | null>(initialDifficulty ?? null);

    // "Hit Torso?" checkbox for perkCenterOfMass: starts checked, locked after rolling.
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

    const extraComplications: number[] = [];
    let baseComplication = complicationFrom;
    if (isType(itemData, 'weapon')) {
        if (itemData.QUALITIES.includes('qualityUnreliable')) {
            baseComplication -= 1;
        }
        if (isSneakAttacking && itemData.QUALITIES.includes('qualitySpecialNoisy')) {
            baseComplication -= 1;
        }
    }
    // TODO not sure if when more feats affecting threshold are applied, the merged result is correct
    //  maybe we could merge thresholdDelta e additionalThresholds if it makes sense rule-wise
    //  The problem arises as some perks mention increase in complication range, while other specifically
    //  say that the complication happens at 20 AND 19 for example
    const complicationModifiers = getRollComplicationModifiers(character, {
        ...(isType(itemData, 'weapon') ? { itemData } : {}),
        ...(isCharacterSkill(skillId) ? { skillId } : {}),
        traits: rollerTraits,
    });
    baseComplication += complicationModifiers.thresholdDelta;
    extraComplications.push(...complicationModifiers.additionalThresholds);
    const complicationValue = Math.min(baseComplication, ...extraComplications);

    // AP Cost calculation — relevant only for roller = undefined
    const getApCost = () => {
        if (hasRolled) {
            return initialApCost;
        }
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
    const isSuccess = hasRolled && difficulty !== null && !autoFail && successCount >= difficulty;
    // Successes above the difficulty become AP for the group, on the player's own tests only
    // (not a companion's or the Mysterious Stranger's)
    const apGained = isSuccess && !roller ? successCount - difficulty! : 0;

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
    const appliedApGain = useRef(0);
    const settleApGain = () => {
        const delta = apGained - appliedApGain.current;
        if (delta > 0) {
            groupAp.gain(delta);
        } else if (delta < 0) {
            groupAp.spend(-delta);
        }
        appliedApGain.current = apGained;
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

        if (luckCost > 0) {
            updateCharacter(prev => ({
                currentLuck: Math.max(0, calculateCharacter(prev).currentLuck - luckCost),
            }));
        }
    };

    if (!skillId) {
        return null;
    }

    function toggleAiming(checked: boolean) {
        if (isType(itemData, 'weapon') && itemData.QUALITIES.includes('qualityInaccurate')) {
            return;
        }
        setIsAiming(checked);
        if (!checked) {
            // Conditions of the Aim go with it
            setAttackConditions(prev =>
                prev.filter(id => !attackConditionToggles.find(c => c.id === id)?.requiresAim),
            );
        }
    }

    function toggleAttackCondition(id: AttackConditionId, checked: boolean) {
        setAttackConditions(prev => (checked ? [...prev, id] : prev.filter(c => c !== id)));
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
                                    attackConditions,
                                    hasSneakAttack: isSneakAttacking,
                                    roller,
                                    hitTorso: hitLocation === 'torso',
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

            <div className="row l-distributed l-lastSmall">
                <span>{t('difficulty')}</span>
                {/* -1 stands for "no difficulty set", shown as a dash */}
                <Stepper
                    label={t('difficulty')}
                    value={difficulty ?? -1}
                    min={-1}
                    max={MAX_DIFFICULTY}
                    display={difficulty ?? '–'}
                    onChange={next => setDifficulty(next < 0 ? null : next)}
                />
            </div>

            {!isMysteriousStranger &&
                !isCompanion &&
                isType(itemData, 'weapon') && ( // Show attack options only when rolling for a weapon
                    <>
                        <div className="row l-distributed l-lastSmall">
                            <span>{t('actionAim')}?</span>
                            <div>
                                <input
                                    type="checkbox"
                                    className="themed-svg"
                                    data-icon="attack"
                                    checked={isAiming}
                                    disabled={hasRolled}
                                    onChange={e => toggleAiming(e.target.checked)}
                                    aria-label={t('actionAim')}
                                />
                            </div>
                        </div>

                        {attackConditionToggles
                            .filter(condition => !condition.requiresAim || isAiming)
                            .map(condition => {
                                const label = t(`attackCondition${capitalize(condition.id)}`);
                                return (
                                    <div
                                        key={condition.id}
                                        className="row l-distributed l-lastSmall"
                                    >
                                        <span>{label}</span>
                                        <div>
                                            <input
                                                type="checkbox"
                                                className="themed-svg"
                                                data-icon="attack"
                                                checked={attackConditions.includes(condition.id)}
                                                disabled={hasRolled}
                                                onChange={e =>
                                                    toggleAttackCondition(
                                                        condition.id,
                                                        e.target.checked,
                                                    )
                                                }
                                                aria-label={label}
                                            />
                                        </div>
                                    </div>
                                );
                            })}

                        <div className="row l-distributed l-lastSmall">
                            <span>{t('sneakAttack')}?</span>
                            <div>
                                <input
                                    type="checkbox"
                                    className="themed-svg"
                                    data-icon="attack"
                                    checked={isSneakAttacking}
                                    disabled={hasRolled}
                                    onChange={e => setIsSneakAttacking(e.target.checked)}
                                    aria-label={t('sneakAttack')}
                                />
                            </div>
                        </div>
                    </>
                )}

            {/* Center of Mass: Hit Torso? checkbox – visible only for ranged weapons */}
            {Object.entries(rollToggleables).map(([k, v]) => {
                return (
                    <div key={k} className="row l-distributed l-lastSmall">
                        <span>{t(`hit${capitalize(v[0]!)}`)}</span>
                        {/* TODO Find a better way */}
                        <input
                            type="checkbox"
                            className="themed-svg"
                            data-icon="attack"
                            checked={hitLocation === v[0]}
                            onChange={e => setHitLocation(e.target.checked ? v[0]! : null)}
                            disabled={hasRolled}
                        />
                        {/* TODO use selector if v.length>1 */}
                    </div>
                );
            })}
            {/* Costs on one row, as in the damage popup */}
            {!isCompanion && (
                <div
                    className={`dice-popup__costs d20-popup__costs ${
                        !roller ? 'dice-popup__costs--ranged' : 'dice-popup__costs--close'
                    }`}
                >
                    {/* Over the pool is only a warning: the rest is given to the GM */}
                    {!roller && <ApCostRow ap={getApCost()} warn={!hasRolled} />}
                    {!isCompanion && (
                        <div className="row dice-popup__cost-row">
                            <span>{t('luck')}:</span>
                            <span>
                                {luckCost} / {currentLuck}
                            </span>
                        </div>
                    )}
                </div>
            )}

            <hr />

            <div className="stack no-gap">
                <span className="h3">
                    {t('successes')}: {hasRolled ? successCount : '?'}
                    {hasRolled && difficulty !== null && (
                        <> · {t(isSuccess ? 'rollSucceeded' : 'rollFailed')}</>
                    )}
                </span>
                {apGained > 0 && (
                    <span className="h5">
                        +{apGained} {t('ap')}
                    </span>
                )}
            </div>
        </BasePopup>
    );
}

export default D20Popup;
