import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import Tag from '@/shared/ui/Tag.tsx';
import { D6Dice } from '@/app/dice/dice.tsx';
import { EFFECT_OUTCOMES } from '@/app/dice/D6Popup.tsx';
import { CreatureType, getHitLocationFromRoll, rollD20 } from '@/app/dice/diceUtils.ts';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { SoundManager } from '@/services/SoundManager.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import { isCloseCombat } from '@/features/item/utils.ts';
import { getNpcDamageDice, parseEffect, type NpcWeapon } from '@/features/overseer/npc.ts';
import { useOverseerAp } from '@/app/overseer/combat/combatAp.ts';
import { getWeaponLabel } from '@/app/overseer/combat/weaponLabel.ts';

export interface NpcDamagePopupProps {
    weapon: NpcWeapon;
    /** Melee damage bonus of the attacker (character presets), added to melee attacks only. */
    meleeBonus: number;
    onClose: () => void;
}

/** Melee attacks may buy up to 3 more d6 with AP, one each. */
const MAX_MELEE_EXTRA = 3;

type Die = number | '?';

const rollD6 = () => Math.floor(Math.random() * 6) + 1;

/**
 * An NPC's damage roll. NPCs track no ammo, so a ranged attack adds no dice and has no Burst,
 * except once per combat when the NPC lets rip (Fire Rate in d6, twice for Gatling, Burst free).
 * A melee attack may buy up to 3 d6 with the Overseer's AP.
 */
function NpcDamagePopup({ weapon, meleeBonus, onClose }: Readonly<NpcDamagePopupProps>) {
    const { t } = useTranslation();
    const { showAlert } = usePopup();
    const pool = useOverseerAp();

    const isMelee = isCloseCombat(weapon.category);
    const canLetRip = !isMelee && weapon.fireRate > 0;
    const [letRip, setLetRip] = useState(false);
    const [extra, setExtra] = useState(0);
    const [dice, setDice] = useState<Die[] | null>(null);
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [rerolled, setRerolled] = useState<Set<number>>(new Set());
    const [creatureType, setCreatureType] = useState<CreatureType>('humanoid');
    const [locationRoll, setLocationRoll] = useState(rollD20);

    const baseCount = getNpcDamageDice(weapon, { meleeBonus, letRip });
    const hasRolled = dice !== null;
    const shown: Die[] =
        dice ?? new Array<Die>(baseCount + (isMelee ? MAX_MELEE_EXTRA : 0)).fill('?');

    // Burst only when letting rip; every other effect of the weapon applies
    const effects = weapon.effects
        .map(parseEffect)
        .filter(({ effect }) => effect !== 'effectBurst' || letRip);
    if (letRip && !effects.some(e => e.effect === 'effectBurst')) {
        effects.push({ effect: 'effectBurst', rating: 0 });
    }
    const hasVicious = effects.some(e => e.effect === 'effectVicious');
    const hasRadioactive = effects.some(e => e.effect === 'effectRadioactive');

    const rolled = (dice ?? []).filter((v): v is number => v !== '?');
    const effectCount = rolled.filter(v => v === 3 || v === 4).length;
    const baseDamage =
        effectCount + rolled.filter(v => v === 1).length + rolled.filter(v => v === 2).length * 2;
    const viciousBonus = hasVicious ? effectCount : 0;

    const handleRoll = () => {
        if (!dice) {
            if (extra > pool.available) {
                showAlert(t('combatNotEnoughAp'));
                return;
            }
            pool.spend(extra);
            const count = baseCount + extra;
            SoundManager.playDiceRoll(count);
            setDice(shown.map((_, i) => (i < count ? rollD6() : '?')));
            return;
        }
        if (selected.size === 0) {
            return;
        }
        SoundManager.playDiceRoll(selected.size);
        setDice(dice.map((value, i) => (selected.has(i) ? rollD6() : value)));
        setRerolled(new Set([...rerolled, ...selected]));
        setSelected(new Set());
    };

    const handleDieClick = (index: number) => {
        if (!hasRolled) {
            if (index < baseCount) {
                return;
            }
            const wanted = index - baseCount + 1;
            setExtra(extra >= wanted ? wanted - 1 : wanted);
            return;
        }
        if (shown[index] === '?' || rerolled.has(index)) {
            return;
        }
        const next = new Set(selected);
        if (next.has(index)) {
            next.delete(index);
        } else {
            next.add(index);
        }
        setSelected(next);
    };

    const effectDetails = effectCount
        ? effects.flatMap(({ effect, rating }) => {
              const outcome = EFFECT_OUTCOMES[effect];
              if (outcome === undefined) {
                  return [];
              }
              if (outcome === null) {
                  return [t(effect)];
              }
              const value = effectCount * (rating || 1);
              return [`${t(effect)} ${t(outcome, { n: effectCount, value })}`];
          })
        : [];

    return (
        <BasePopup
            title={getWeaponLabel(weapon, t)}
            onClose={onClose}
            footerChildren={
                <Button
                    variant="primary"
                    grow
                    onClick={handleRoll}
                    disabled={hasRolled && selected.size === 0}
                >
                    {t(hasRolled ? 'reroll' : 'roll')}
                </Button>
            }
        >
            {(effects.length > 0 || weapon.qualities.length > 0) && (
                <div className="row l-centered dice-popup__tags">
                    {effects.map(({ effect, rating }) => (
                        <Tag key={effect} tooltipId={`${effect}Description`}>
                            {[t(effect), rating || ''].filter(Boolean).join(' ')}
                        </Tag>
                    ))}
                    {weapon.qualities.map(quality => {
                        const [id = quality, option] = quality.split(':');
                        return (
                            <Tag key={quality} isEmpty tooltipId={`${id}Description`}>
                                {[t(id), option ? t(option) : ''].filter(Boolean).join(' ')}
                            </Tag>
                        );
                    })}
                </div>
            )}

            {canLetRip && (
                <div className="row l-distributed l-lastSmall">
                    <span title={t('combatLetRipHint')}>{t('combatLetRip')}</span>
                    <input
                        type="checkbox"
                        className="themed-svg"
                        data-icon="attack"
                        checked={letRip}
                        disabled={hasRolled}
                        onChange={e => setLetRip(e.target.checked)}
                        aria-label={t('combatLetRip')}
                    />
                </div>
            )}

            <hr className="dice-popup__divider" />

            <span className="u-font-s u-flex-shrink-0">{t('hitLocation')}:</span>
            <div className="row dice-popup__hit-location">
                <select
                    value={creatureType}
                    onChange={e => setCreatureType(e.target.value as CreatureType)}
                    className="dice-popup__select dice-popup__select--fill"
                >
                    {sortByLocalizedLabel(['humanoid', 'mrHandy', 'securitron'] as const, t).map(
                        type => (
                            <option key={type} value={type}>
                                {t(type)}
                            </option>
                        ),
                    )}
                </select>
                <span className="dice-popup__hit-location-value">
                    {t(getHitLocationFromRoll(locationRoll, creatureType))}
                </span>
                <IconButton
                    icon="fas fa-dice"
                    label={t('rerollHitLocation')}
                    onClick={() => {
                        SoundManager.playDiceRoll(1);
                        setLocationRoll(rollD20());
                    }}
                />
            </div>

            <hr className="dice-popup__divider" />

            <div className="dice-popup__dice-section">
                <div className="dice-popup__dice-grid dice-popup__dice-grid--priced">
                    {shown.map((value, index) => {
                        const isExtra = index >= baseCount;
                        if (hasRolled && value === '?') {
                            return null;
                        }
                        return (
                            // eslint-disable-next-line react/no-array-index-key -- a die is its position
                            <div key={index} className="d6-popup__die">
                                <D6Dice
                                    value={value}
                                    displayValue={
                                        !hasRolled && isExtra && index >= baseCount + extra
                                            ? '+'
                                            : undefined
                                    }
                                    isActive={
                                        hasRolled ? selected.has(index) : index < baseCount + extra
                                    }
                                    isRerolled={rerolled.has(index)}
                                    onClick={() => handleDieClick(index)}
                                />
                                {hasRolled ? (
                                    selected.has(index) && (
                                        <span className="d6-popup__reroll-mark">↻</span>
                                    )
                                ) : (
                                    <span className="d6-popup__die-label">
                                        {isExtra ? `1 ${t('ap')}` : ''}
                                    </span>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            <hr className="dice-popup__divider" />

            <div className="d6-popup__result">
                <div className="d6-popup__result-column">
                    <span className="d6-popup__result-label">
                        {t('damage')}{' '}
                        <i className="d6-popup__damage-types">
                            {weapon.damageTypes.map(type => t(type)).join(' / ')}
                        </i>
                    </span>
                    <span className="h2 d6-popup__result-value">
                        {hasRolled ? baseDamage + viciousBonus : '?'}
                        {hasRolled && hasRadioactive && effectCount > 0 && (
                            <span className="d6-popup__result-extra">
                                {' '}
                                {t('rollEffectRadioactive', { n: effectCount })}
                            </span>
                        )}
                    </span>
                    {viciousBonus > 0 && (
                        <span className="d6-popup__result-detail">
                            ({baseDamage} + {viciousBonus} {t('effectVicious')})
                        </span>
                    )}
                </div>
                <div className="d6-popup__result-column">
                    <span className="d6-popup__result-label">{t('totalEffects')}</span>
                    <span className="h2 d6-popup__result-value">
                        {hasRolled ? effectCount : '?'}
                    </span>
                    {effectDetails.map(detail => (
                        <span key={detail} className="d6-popup__result-detail">
                            {detail}
                        </span>
                    ))}
                </div>
            </div>

            {isMelee && (
                <>
                    <hr className="dice-popup__divider" />
                    <div className="dice-popup__costs dice-popup__costs--close">
                        <div className="row dice-popup__cost-row">
                            <span>{t('overseerAP')}:</span>
                            <span>
                                {extra}
                                {` / ${pool.available}`}
                            </span>
                        </div>
                    </div>
                </>
            )}
        </BasePopup>
    );
}

export default NpcDamagePopup;
