import { useEffect, useMemo, useRef, useState } from 'react';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useTranslation } from 'react-i18next';
import {
    CreatureType,
    getHitLocationFromRoll,
    rollD20,
} from '@/app/dice/diceUtils.ts';
import { CharacterItem } from '@/features/character/model/types.ts';
import { GenericPopupProps } from '@/shared/ui/types.ts';
import Tag from '@/shared/ui/Tag.tsx';
import { RollerType, usePopup } from '@/app/shell/PopupContext.tsx';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import DialogPortal from '@/shared/ui/DialogPortal.tsx';
import PopupHeader from '@/shared/ui/PopupHeader.tsx';
import useDice from '@/app/dice/useDice.ts';
import { D6Dice, getFaceClass } from '@/app/dice/dice.tsx';

import { isCloseCombat } from '@/features/item/utils.ts';
import { useWeaponStats } from '@/app/dice/useWeaponStats.ts';
import { consumeAmmo } from '@/features/character/save/inventoryOps.ts';
import { getWeaponAmmoCount } from '@/features/character/calculations/inventory.ts';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import type { FeatRollAction } from '@/features/character/feats/types';
import { getRollActions, getWeaponEffects } from '@/features/character/feats/rules';
import { MYSTERIOUS_STRANGER_FEATS } from '@/features/character/feats/perks/perkMysteriousStranger.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import { SoundManager } from '@/services/SoundManager.ts';

export interface D6PopupProps extends GenericPopupProps {
    usingItem: CharacterItem;
    hasAimed?: boolean;
    hasSneakAttack?: boolean;
    roller?: RollerType;
    hitTorso?: boolean;
}

function D6Popup({
    onClose,
    usingItem,
    hasAimed = false,
    hasSneakAttack = false,
    roller = undefined,
    hitTorso = false,
}: Readonly<D6PopupProps>) {
    const { t } = useTranslation();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const { character, updateCharacter } = useCharacter();
    const { showConfirm } = usePopup();

    // Get weapon data with mods applied
    // TODO result is forced to not be null, decide how to handle it better
    const weaponStats = useWeaponStats(usingItem, hasSneakAttack, roller)!;

    const { itemData, damageBonus, fireRateBonus, ammoCount, ammoPerShot, legendaryMods } =
        weaponStats;

    const fireRateNum = Number(itemData.FIRE_RATE) || 0;
    const ammoStep = roller ? 0 : ammoPerShot;

    // Checks on EFFECTS and QUALITIES
    const weaponEffects = getWeaponEffects(
        character,
        itemData,
        hasAimed,
        roller === 'mysteriousStranger' ? MYSTERIOUS_STRANGER_FEATS : character,
    );
    const hasWeaponVicious = weaponEffects.some(e => e.effect === 'effectVicious');
    const hasBurst = weaponEffects.some(e => e.effect === 'effectBurst');
    const isGatling = itemData.QUALITIES.includes('qualityGatling');
    const isAccurate = itemData.QUALITIES.includes('qualityAccurate');
    const canRerollHitLocation = itemData.REROLL_HIT_LOCATION === true;

    // User-selectable extra hits type for Accurate + Aimed
    const canChooseExtraHitsType =
        !isCloseCombat(itemData.CATEGORY) && //
        hasAimed &&
        isAccurate && // aiming + accurate allows to roll more damage (PA)
        fireRateNum > 0;

    // Extra dice: AP or AMMO cost?
    const defaultExtraHitType = isCloseCombat(itemData.CATEGORY)
        ? 'ap'
        : fireRateNum > 0
          ? 'ammo'
          : hasAimed && isAccurate
            ? 'ap'
            : null;

    const [extraHitTypeChoice, setExtraHitTypeChoice] = useState<'ap' | 'ammo' | null>(null);
    const extraHitsType = canChooseExtraHitsType
        ? (extraHitTypeChoice ?? defaultExtraHitType)
        : defaultExtraHitType;

    // Number of Damage dice
    const diceCount = itemData.DAMAGE_RATING + damageBonus;

    // Number of Extra dice
    const extraDiceCount = useMemo(() => {
        if (roller) {
            return 0;
        }
        if (isCloseCombat(itemData.CATEGORY)) {
            return 3; // Melee always has 3 extra dice (AP)
        }
        if (extraHitsType === 'ammo') {
            return Math.max(0, (fireRateNum + fireRateBonus) * (isGatling ? 2 : 1));
        }
        if (extraHitsType === 'ap') {
            return 3;
        }
        return 0;
    }, [roller, itemData.CATEGORY, extraHitsType, fireRateNum, fireRateBonus, isGatling]);

    // State
    const [hasRolled, setHasRolled] = useState(false);
    const [diceValues, setDiceValues, diceActive, setDiceActive, diceRerolled, setDiceRerolled] =
        useDice(diceCount, diceCount, roller ? diceCount : 0);
    const [
        extraDiceValues,
        setExtraDiceValues,
        extraDiceActive,
        setExtraDiceActive,
        extraDiceRerolled,
        setExtraDiceRerolled,
    ] = useDice(
        extraDiceCount,
        0,
        roller ? extraDiceCount : 0, // just in case, not actually needed
    );

    // Reinitialize extra dice arrays when count changes
    useEffect(() => {
        // If switching mode before rolling, reset ammo cost appropriately
        if (!hasRolled && !isCloseCombat(itemData.CATEGORY)) {
            setAmmoCost(ammoStep);
            setExtraDiceValues(new Array(extraDiceCount).fill('?'));
            setExtraDiceRerolled(new Array(extraDiceCount).fill(false));
            setExtraDiceActive(new Array(extraDiceCount).fill(false));
        }
    }, [
        ammoStep,
        extraDiceCount,
        extraHitsType,
        hasRolled,
        itemData.CATEGORY,
        setExtraDiceActive,
        setExtraDiceRerolled,
        setExtraDiceValues,
    ]);

    const [ammoCost, setAmmoCost] = useState(ammoStep);
    const [targetCreatureType, setTargetCreatureType] = useState<CreatureType>('humanoid');
    const [hitLocationRoll, setHitLocationRoll] = useState(() => (hitTorso ? 3 : rollD20())); // d20 roll for hit location (1-20); 3 = torso for both humanoid and mrHandy
    const hitLocation = getHitLocationFromRoll(hitLocationRoll, targetCreatureType);

    // States relative to PERKS
    const [burstEffectsUsed, setBurstEffectsUsed] = useState(0); // Number of burst effects activated

    const [meltdownDiceValues, setMeltdownDiceValues] = useState<number[]>([]); // Meltdown dice results

    // Meltdown functions
    const getMeltdownDiceCount = () => {
        return Math.floor(diceCount / 2);
    };
    const rollMeltdownDice = () => {
        const diceCount = getMeltdownDiceCount();
        const rolls = Array.from({ length: diceCount }, () => Math.floor(Math.random() * 6) + 1);
        setMeltdownDiceValues(rolls);
        // Rolling the explosion uses Meltdown for this weapon, even if the result is not confirmed
        setActionUsages(prev => ({ ...prev, perkMeltdown: 1 }));
    };
    const getMeltdownEffectCount = () => {
        return meltdownDiceValues.filter(roll => roll === 3 || roll === 4).length;
    };
    const closeMeltdownPopup = () => {
        setActiveModalId(null);
        setMeltdownDiceValues([]);
    };
    const confirmMeltdown = () => {
        closeMeltdownPopup();
    };

    // Count functions
    const getActiveDiceCount = () => diceActive.filter(Boolean).length;
    const getActiveExtraDiceCount = () => extraDiceActive.filter(Boolean).length;
    const getActiveCount = () => getActiveDiceCount() + getActiveExtraDiceCount();

    const getRerolledDiceCount = () => diceRerolled.filter(Boolean).length;
    const getRerolledExtraDiceCount = () => extraDiceRerolled.filter(Boolean).length;
    const getRerolledCount = () => getRerolledDiceCount() + getRerolledExtraDiceCount();

    // Luck Cost calculation (1 luck per 3 rerolled dice)
    const getLuckCost = () => {
        if (!hasRolled) {
            return 0;
        }

        const rerolledCount = getRerolledCount();
        const payedLeftover = rerolledCount % 3;
        const freeRerolls = payedLeftover > 0 ? 3 - payedLeftover : 0;
        const luckCost = Math.ceil((getActiveCount() - freeRerolls) / 3);

        return Math.max(0, luckCost);
    };

    // Count damage and effects
    const getDamage1Count = () => {
        return [...diceValues, ...extraDiceValues].filter(c => c === 1).length;
    };
    const getDamage2Count = () => {
        return [...diceValues, ...extraDiceValues].filter(c => c === 2).length;
    };
    const getEffectCount = () => {
        return [...diceValues, ...extraDiceValues].filter(c => c === 3 || c === 4).length;
    };

    const getTotalDamage = () => {
        if (!hasRolled) {
            return '?';
        }
        const effects = getEffectCount();
        const damage1 = getDamage1Count();
        const damage2 = getDamage2Count();
        const baseDamage = effects + damage1 + damage2 * 2;
        let result = baseDamage;
        let extra = '';
        const hasVicious = hasWeaponVicious || hasSneakAttack;
        const sneakAttackBonus = hasSneakAttack && hasWeaponVicious ? 2 : 0;
        const sneakAttackSuffix = sneakAttackBonus > 0 ? `+${sneakAttackBonus}` : '';
        const hasRadioactive = weaponEffects.some(e => e.effect === 'effectRadioactive');
        if (hasVicious) {
            result += effects + sneakAttackBonus;
            extra += ` (${baseDamage}+${effects}${sneakAttackSuffix})`;
        }
        if (hasRadioactive) {
            extra += ` +${effects}rads`; // TODO ugly UI, improve (ie with FatMan)
        }
        return `${result}${extra}`;
    };

    const getTotalEffects = () => {
        if (!hasRolled) {
            return '?';
        }
        return getEffectCount();
    };

    // Handle damage dice click
    const handleDiceClick = (index: number) => {
        // Only toggle if rolled and not already rerolled
        if (hasRolled && !diceRerolled[index]) {
            setDiceActive(prev => {
                const newActive = [...prev];
                newActive[index] = !newActive[index];
                return newActive;
            });
        }
    };

    // Handle extra dice click
    const handleExtraDiceClick = (index: number) => {
        if (!hasRolled) {
            // Before rolling: activate/deactivate extra dice (costs ammo)
            const isActivating = !extraDiceActive[index];

            // TODO this part can be improved
            // Check ammo availability
            let ammoId: string | undefined = itemData.AMMO_TYPE;
            if (ammoId === 'self') {
                ammoId = itemData.ID;
            }
            if (ammoId === 'na') {
                ammoId = undefined;
            }

            if (extraHitsType === 'ammo' && isActivating && ammoId) {
                if (ammoCount < ammoCost + ammoStep) {
                    alert(t('notEnoughAmmoAlert'));
                    return;
                }
            }

            setExtraDiceActive(prev => {
                const newActive = [...prev];
                newActive[index] = !newActive[index];

                // Gatling: toggle pairs
                if (isGatling) {
                    const indexOffset = index % 2 === 0 ? 1 : -1;
                    newActive[index + indexOffset] = newActive[index];
                }

                return newActive;
            });

            // Update ammo cost only if extra hits are ammo-based
            if (extraHitsType === 'ammo' && ammoId) {
                setAmmoCost(prev => prev + (isActivating ? 1 : -1) * ammoStep);
            }
        } else if (extraDiceValues[index] !== '?' && !extraDiceRerolled[index]) {
            setExtraDiceActive(prev => {
                const newActive = [...prev];
                newActive[index] = !newActive[index];
                return newActive;
            });
        }
    };

    const spendResources = (ammo: number, luck: number, reservedAmmo = burstEffectsUsed) => {
        let spent = false;
        updateCharacter(prev => {
            const current = calculateCharacter(prev);
            if (current.currentLuck < luck) {
                alert(t('notEnoughLuckAlert'));
                return {};
            }
            if (!roller && getWeaponAmmoCount(itemData, current, usingItem) < ammo + reservedAmmo) {
                alert(t('notEnoughAmmoAlert'));
                return {};
            }
            spent = true;
            // Update luck
            return {
                items: consumeAmmo(prev, itemData, roller ? 0 : ammo, usingItem),
                currentLuck: current.currentLuck - luck,
            };
        });
        return spent;
    };

    // Handle roll/reroll
    const handleRoll = () => {
        if (getActiveCount() === 0) {
            alert(t('selectDiceAlert'));
            return;
        }

        const luckCost = getLuckCost();
        // First roll: consume ammo
        // Only consume base ammo cost on first roll
        // Historical TODO addressed by consumeAmmo:
        // TODO this removes from ALL the objects with that id, renamed items at risk
        if (!spendResources(hasRolled ? 0 : ammoCost, luckCost)) {
            return;
        }
        SoundManager.playDiceRoll(getActiveCount());

        // Roll damage dice
        const newValues = [...diceValues];
        const newRerolled = [...diceRerolled];
        diceActive.forEach((isActive, index) => {
            if (isActive) {
                newValues[index] = Math.floor(Math.random() * 6) + 1;
                if (hasRolled) {
                    newRerolled[index] = true;
                }
            }
        });
        setDiceValues(newValues);
        setDiceRerolled(newRerolled);
        setDiceActive(new Array(diceCount).fill(false));

        // Roll extra dice
        const newExtraClasses = [...extraDiceValues];
        const newExtraRerolled = [...extraDiceRerolled];
        extraDiceActive.forEach((isActive, index) => {
            if (isActive) {
                newExtraClasses[index] = Math.floor(Math.random() * 6) + 1;
                if (hasRolled) {
                    newExtraRerolled[index] = true;
                }
            }
        });
        setExtraDiceValues(newExtraClasses);
        setExtraDiceRerolled(newExtraRerolled);
        setExtraDiceActive(new Array(extraDiceCount).fill(false));

        if (!hasRolled) {
            setAmmoCost(0); // Reset cost after consuming
        }

        setHasRolled(true);
    };

    const payBurstAmmo = () => {
        // Consume burst ammo if any were selected
        if (burstEffectsUsed > 0 && itemData && !isCloseCombat(itemData.CATEGORY)) {
            return spendResources(burstEffectsUsed, 0, 0);
        }
        return true;
    };

    const [actionUsages, setActionUsages] = useState<Record<string, number>>({});
    const [activeModalId, setActiveModalId] = useState<string | null>(null);

    useEffect(() => {
        if (activeModalId && dialogRef.current) {
            dialogRef.current.showModal();
        } else if (!activeModalId && dialogRef.current) {
            dialogRef.current.close();
        }
    }, [activeModalId]);

    // Get applicable actions for this character & weapon
    const rollActions = useMemo(() => {
        if (roller) {
            return [];
        } // Popups used by "roller" mode never show perk buttons
        return getRollActions(character).filter(action => action.isApplicable(character, itemData));
    }, [character, itemData, roller]);

    // 2. Action execution handler
    const handleActionClick = (action: FeatRollAction) => {
        // If action opens a modal (like Meltdown)
        if (action.modalId) {
            setActiveModalId(action.modalId);
            return;
        }

        // Otherwise show standard confirm dialog
        const maxUses = action.getMaxUses?.(character) ?? 1;
        const currentUsed = actionUsages[action.id] ?? 0;
        const rankSuffix = maxUses > 1 ? ` (${currentUsed + 1}/${maxUses})` : '';

        showConfirm(
            `${t(action.id)}${rankSuffix}\n\n${action.getContent(t, getTotalDamage())}`,
            () => {
                // Deduct Luck if required
                // Deduct Ammo if required
                if (!spendResources(action.cost?.ammo ?? 0, action.cost?.luck ?? 0)) {
                    return;
                }
                // Increment usage count
                setActionUsages(prev => ({ ...prev, [action.id]: (prev[action.id] ?? 0) + 1 }));
            },
        );
    };

    return (
        <>
            <BasePopup
                title={itemData.ID}
                onClose={onClose}
                beforeClose={payBurstAmmo}
                footerChildren={
                    <>
                        {(!hasRolled ||
                            !(diceRerolled.every(Boolean) && extraDiceRerolled.every(Boolean))) && (
                            <button
                                className="confirmButton"
                                onClick={handleRoll}
                                disabled={
                                    !isCloseCombat(itemData.CATEGORY) &&
                                    ammoCount < ammoCost + burstEffectsUsed
                                }
                            >
                                {hasRolled ? t('reroll') : t('roll')}
                            </button>
                        )}

                        {rollActions.map(action => {
                            const maxUses = action.getMaxUses?.(character) ?? 1;
                            const usedCount = actionUsages[action.id] ?? 0;

                            const isMaxedOut = usedCount >= maxUses;
                            const lacksLuck = (action.cost?.luck ?? 0) > character.currentLuck;
                            const lacksAmmo =
                                (action.cost?.ammo ?? 0) + burstEffectsUsed > ammoCount;
                            const isDisabled = !hasRolled || isMaxedOut || lacksLuck || lacksAmmo;

                            // Shows uses spent so far, e.g. 0/2 -> 1/2 -> 2/2 (disabled)
                            const rankSuffix = maxUses > 1 ? ` (${usedCount}/${maxUses})` : '';

                            return (
                                <button
                                    key={action.id}
                                    className="confirmButton"
                                    onClick={() => handleActionClick(action)}
                                    disabled={isDisabled}
                                    title={t(`${action.id}Description`)}
                                >
                                    {t(action.id)}
                                    {rankSuffix}
                                </button>
                            );
                        })}
                    </>
                }
            >
                <div className="stack no-gap">
                    {/* Damage Type */}
                    <div className="h4">
                        {t('damage')}: {itemData.DAMAGE_TYPES.map(dt => t(dt)).join(', ')}
                    </div>

                    {/* Effects and Qualities Tags */}
                    {(weaponEffects.length > 0 ||
                        itemData.QUALITIES.length > 0 ||
                        legendaryMods.length > 0 ||
                        hasSneakAttack) && (
                        <div className="row l-centered dice-popup__tags">
                            {weaponEffects.map(e => {
                                const values = [];
                                let other = {};
                                if (e.level) {
                                    values.push(e.level);
                                }
                                if (e.bonus) {
                                    values.push(e.bonus);
                                    other = {
                                        color: 'var(--warning-color)',
                                    };
                                }
                                const label = [t(e.effect), values.join('+')]
                                    .filter(Boolean)
                                    .join(' ');
                                return (
                                    <Tag
                                        key={e.effect}
                                        tooltipId={`${e.effect}Description`}
                                        {...other}
                                    >
                                        {label}
                                    </Tag>
                                );
                            })}

                            {hasSneakAttack && !hasWeaponVicious && (
                                <Tag
                                    key="sneakAttackVicious"
                                    tooltipId="effectViciousDescription"
                                    color={'var(--warning-color)'}
                                >
                                    {t('effectVicious')}
                                </Tag>
                            )}

                            {itemData.QUALITIES.map(effect => {
                                const [qualityType, qualityOpt] = effect.split(':');
                                let displayValue = t(qualityOpt!);
                                if (displayValue) {
                                    displayValue = ` ${displayValue}`;
                                }
                                const displayText = `${t(qualityType!)}${displayValue}`;
                                return (
                                    <Tag
                                        key={effect}
                                        isEmpty={true}
                                        tooltipId={`${qualityType}Description`}
                                    >
                                        {displayText}
                                    </Tag>
                                );
                            })}

                            {legendaryMods.map(effect => {
                                return (
                                    <Tag
                                        key={effect}
                                        tooltipId={`${effect}Description`}
                                        color={'var(--warning-color)'}
                                    >
                                        {t(effect)}
                                    </Tag>
                                );
                            })}
                        </div>
                    )}
                </div>

                <hr className="dice-popup__divider" />

                <span className="u-font-s u-flex-shrink-0">{t('hitLocation')}:</span>
                {/* Hit Location - compact single row */}
                <div
                    className="row dice-popup__hit-location"
                >
                    <select
                        value={targetCreatureType}
                        onChange={e => setTargetCreatureType(e.target.value as CreatureType)}
                        className="dice-popup__select dice-popup__select--fill"
                    >
                        {sortByLocalizedLabel(
                            ['humanoid', 'mrHandy'] as const,
                            t,
                        ).map(creatureType => (
                            <option key={creatureType} value={creatureType}>
                                {t(creatureType)}
                            </option>
                        ))}
                    </select>
                    <span
                        className="dice-popup__hit-location-value"
                    >
                        {t(hitLocation)}
                    </span>
                    {canRerollHitLocation && (
                        <button
                            onClick={() => {
                                SoundManager.playDiceRoll(1);
                                setHitLocationRoll(rollD20());
                            }}
                            className="dice-popup__reroll"
                            title={t('rerollHitLocation')}
                        >
                            <i className="fas fa-dice"></i>
                        </button>
                    )}
                </div>

                <hr className="dice-popup__divider" />

                {/* Dice Section - fixed height container with grid layout */}
                <div className="dice-popup__dice-section">
                    {/* Damage Dice */}
                    <div
                        className="dice-popup__dice-grid"
                        style={{ marginBottom: extraDiceCount > 0 ? '0.5rem' : '0' }}
                    >
                        {diceValues.map((value, index) => (
                            <D6Dice
                                value={value}
                                key={index}
                                isActive={diceActive[index]!}
                                isRerolled={diceRerolled[index]!}
                                onClick={() => handleDiceClick(index)}
                            />
                        ))}
                    </div>

                    {/* Extra Hits */}
                    {extraDiceCount > 0 && (
                        <>
                            <div className="row dice-popup__inline-row">
                                <span>{t('extraHits')}</span>
                                {canChooseExtraHitsType ? (
                                    <select
                                        value={extraHitsType || 'ap'}
                                        onChange={e =>
                                            setExtraHitTypeChoice(e.target.value as 'ap' | 'ammo')
                                        }
                                        disabled={hasRolled}
                                        className="dice-popup__select dice-popup__select--compact"
                                    >
                                        {sortByLocalizedLabel(
                                            ['ap', 'ammo'] as const,
                                            t,
                                        ).map(effectType => (
                                            <option key={effectType} value={effectType}>
                                                [{t(effectType)}]
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <span>[{t(extraHitsType ?? '')}]</span>
                                )}
                            </div>
                            <div className="dice-popup__dice-grid">
                                {extraDiceValues.map((value, index) => (
                                    <D6Dice
                                        key={index}
                                        value={value}
                                        isActive={extraDiceActive[index]!}
                                        isRerolled={extraDiceRerolled[index]!}
                                        onClick={() => handleExtraDiceClick(index)}
                                    />
                                ))}
                            </div>
                        </>
                    )}
                </div>

                <hr className="dice-popup__divider" />

                {/* Stats - compact grid */}
                <div className="dice-popup__summary">
                    <div className="dice-popup__summary-item">
                        <div className="dice-popup__summary-label">{t('totalDamage')}</div>
                        <div className="h2 dice-popup__summary-value">
                            {getTotalDamage()}
                        </div>
                    </div>
                    <div className="dice-popup__summary-item">
                        <div className="dice-popup__summary-label">{t('totalEffects')}</div>
                        <div className="h2 dice-popup__summary-value">
                            {getTotalEffects()}
                        </div>
                    </div>
                </div>

                <hr className="dice-popup__divider" />

                {!roller && (
                    <>
                        {/* Costs - compact */}
                        <div
                            className={`dice-popup__costs ${
                                isCloseCombat(itemData.CATEGORY)
                                    ? 'dice-popup__costs--close'
                                    : 'dice-popup__costs--ranged'
                            }`}
                        >
                            {!isCloseCombat(itemData.CATEGORY) && (
                                <div className="row dice-popup__cost-row">
                                    <span>{t('ammo')}:</span>
                                    <span
                                        className="dice-popup__inline-value"
                                    >
                                        {!hasRolled ? (
                                            <span>
                                                {ammoCost} / {ammoCount}
                                            </span>
                                        ) : hasBurst ? (
                                            <>
                                                <select
                                                    value={burstEffectsUsed}
                                                    onChange={e =>
                                                        setBurstEffectsUsed(
                                                            parseInt(e.target.value),
                                                        )
                                                    }
                                                    className="dice-popup__select dice-popup__select--compact"
                                                >
                                                    {Array.from(
                                                        {
                                                            length:
                                                                Math.max(
                                                                    burstEffectsUsed,
                                                                    Math.min(
                                                                        getEffectCount(),
                                                                        ammoCount,
                                                                    ),
                                                                ) + 1,
                                                        },
                                                        (_, i) => (
                                                            <option
                                                                key={i}
                                                                value={i}
                                                                disabled={
                                                                    i >
                                                                    Math.min(
                                                                        getEffectCount(),
                                                                        ammoCount,
                                                                    )
                                                                }
                                                            >
                                                                {i}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                                <span>/ {ammoCount}</span>
                                            </>
                                        ) : (
                                            <span>0 / {ammoCount}</span>
                                        )}
                                    </span>
                                </div>
                            )}

                            <div className="row dice-popup__cost-row">
                                <span>{t('luck')}:</span>
                                <span>
                                    {getLuckCost()} / {character.currentLuck}
                                </span>
                            </div>
                        </div>
                    </>
                )}
            </BasePopup>

            {/* Meltdown Popup - inline dialog for rolling explosion dice */}
            {/* TODO standardize modal actions like Meltdown (include definition in perk*.ts file) */}
            <DialogPortal>
                <dialog
                    ref={dialogRef}
                    style={{
                        padding: '1rem',
                        borderRadius: '8px',
                        minWidth: '300px',
                        maxWidth: '500px',
                    }}
                >
                    <PopupHeader title={t('meltdownTitle')} onClose={closeMeltdownPopup} />
                    <hr />

                    <div style={{ padding: '1rem 0' }}>
                        <p style={{ marginBottom: '1rem', textAlign: 'center' }}>
                            {t('meltdownRollDice', { diceCount: getMeltdownDiceCount() })}
                        </p>

                        <div
                            style={{
                                display: 'flex',
                                gap: '0.5rem',
                                justifyContent: 'center',
                                marginBottom: '1rem',
                                flexWrap: 'wrap',
                            }}
                        >
                            {Array.from({ length: getMeltdownDiceCount() }, (_, index) => {
                                const roll = meltdownDiceValues[index];
                                const diceClass = roll ? getFaceClass(roll) : null;

                                return (
                                    <div key={index} className={`d6-dice dice ${diceClass || ''}`}>
                                        {diceClass ? '' : '?'}
                                    </div>
                                );
                            })}
                        </div>

                        {meltdownDiceValues.length > 0 && (
                            <p style={{ textAlign: 'center', fontWeight: 'bold' }}>
                                {t('meltdownResult', {
                                    effectCount: getMeltdownEffectCount(),
                                    totalDamage: getMeltdownEffectCount(),
                                })}
                            </p>
                        )}
                    </div>

                    <hr />
                    <footer style={{ padding: 0, marginTop: '0.25rem', gap: '0.5rem' }}>
                        <button
                            className="confirmButton"
                            onClick={
                                meltdownDiceValues.length === 0 ? rollMeltdownDice : confirmMeltdown
                            }
                        >
                            {meltdownDiceValues.length === 0 ? t('roll') : t('confirm')}
                        </button>
                        <button className="closeButton" onClick={closeMeltdownPopup}>
                            {t('close')}
                        </button>
                    </footer>
                </dialog>
            </DialogPortal>
        </>
    );
}

export default D6Popup;
