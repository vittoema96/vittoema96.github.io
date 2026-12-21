import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';
import { D20Dice } from '@/app/dice/dice.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { SoundManager } from '@/services/SoundManager.ts';
import {
    getBoughtDiceCost,
    getNpcAttackTest,
    getNpcAttributes,
    getNpcSkills,
    getNpcStats,
    getNpcTest,
    type NpcPreset,
    type NpcWeapon,
} from '@/features/overseer/npc.ts';
import { useCombatLibrary } from '@/app/overseer/combat/useCombatLibrary.ts';
import { useOverseerAp } from '@/app/overseer/combat/combatAp.ts';
import NpcDamagePopup, { type NpcDamagePopupProps } from '@/app/overseer/combat/NpcDamagePopup.tsx';
import { getWeaponLabel } from '@/app/overseer/combat/weaponLabel.ts';

export interface NpcRollPopupProps {
    /** The attack's weapon; without one the popup is a plain test. */
    weapon?: NpcWeapon | undefined;
    /** Preset chosen in advance (a preset card's roll button). */
    presetId?: string | undefined;
    onClose: () => void;
}

/** 2 dice, and up to 3 bought with the Overseer's AP. */
const BASE_DICE = 2;
const MAX_BOUGHT = 3;
const OWN_DICE = BASE_DICE + MAX_BOUGHT;
const MAX_DIFFICULTY = 10;

type Die = number | '?';

/** The default attribute and skill of a preset: the weapon's ones, or its first. */
function getDefaultTest(preset: NpcPreset | undefined, weapon: NpcWeapon | undefined) {
    if (!preset) {
        return { attribute: '', skill: '' };
    }
    if (weapon) {
        return getNpcAttackTest(preset.kind, weapon.category);
    }
    return {
        attribute: getNpcAttributes(preset.kind)[0]!,
        skill: preset.kind === 'creature' ? 'other' : getNpcSkills(preset.kind)[0]!,
    };
}

/**
 * An NPC's d20 test, or its attack with a weapon of the arsenal. With a preset the target number
 * and critical range come from it; without one the Overseer sets them. Bought dice and the AP
 * the test gains use the Overseer's pool.
 */
function NpcRollPopup({ weapon, presetId: initialPresetId, onClose }: Readonly<NpcRollPopupProps>) {
    const { t } = useTranslation();
    const { open, showAlert } = usePopup();
    const presets = useCombatLibrary(state => state.presets);
    const lastPresetId = useCombatLibrary(state => state.lastPresetId);
    const setLastPresetId = useCombatLibrary(state => state.setLastPresetId);

    const startId = initialPresetId ?? lastPresetId;
    const [presetId, setPresetId] = useState(presets.some(p => p.id === startId) ? startId : '');
    const preset = presets.find(p => p.id === presetId);
    const [test, setTest] = useState(() => getDefaultTest(preset, weapon));
    const [manualTarget, setManualTarget] = useState(10);
    const [manualCrit, setManualCrit] = useState(1);
    const [difficulty, setDifficulty] = useState<number | null>(weapon ? 1 : null);
    const [bought, setBought] = useState(0);

    const [hasRolled, setHasRolled] = useState(false);
    const [own, setOwn] = useState<Die[]>(() => new Array(OWN_DICE).fill('?'));
    // Rolled dice picked for a reroll, and dice already rerolled (once each), by position
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [rerolled, setRerolled] = useState<Set<number>>(new Set());

    const pool = useOverseerAp();

    const npcTest = preset ? getNpcTest(preset, test.attribute, test.skill) : null;
    const targetNumber = npcTest ? npcTest.targetNumber : manualTarget;
    const critMax = npcTest ? npcTest.critMax : manualCrit;
    const complicationFrom = weapon?.qualities.includes('qualityUnreliable') ? 19 : 20;
    const apCost = getBoughtDiceCost(bought);

    const choosePreset = (id: string) => {
        setPresetId(id);
        setLastPresetId(id);
        setTest(
            getDefaultTest(
                presets.find(p => p.id === id),
                weapon,
            ),
        );
    };

    const countSuccesses = (dice: Die[]) =>
        dice.reduce<number>(
            (total, value) =>
                value === '?'
                    ? total
                    : total + (value <= targetNumber ? 1 : 0) + (value <= critMax ? 1 : 0),
            0,
        );
    const successes = hasRolled ? countSuccesses(own) : 0;
    const complications = hasRolled
        ? own.filter(v => v !== '?' && v >= complicationFrom).length
        : 0;
    const isSuccess = hasRolled && difficulty !== null && successes >= difficulty;
    const apGained = isSuccess ? successes - difficulty! : 0;

    // AP gained go to the Overseer's pool when the popup closes or opens the damage roll; rerolls and
    // difficulty changes after that add or remove only the difference.
    const appliedGain = useRef(0);
    const settleGain = () => {
        const delta = apGained - appliedGain.current;
        if (delta > 0) {
            pool.gain(delta);
        } else if (delta < 0) {
            pool.spend(-delta);
        }
        appliedGain.current = apGained;
    };

    const rollDie = () => Math.floor(Math.random() * 20) + 1;

    const handleRoll = () => {
        if (!hasRolled) {
            if (apCost > pool.available) {
                showAlert(t('combatNotEnoughAp'));
                return;
            }
            pool.spend(apCost);
            const count = BASE_DICE + bought;
            SoundManager.playDiceRoll(count);
            setOwn(own.map((_, i) => (i < count ? rollDie() : '?')));
            setHasRolled(true);
            return;
        }
        if (selected.size === 0) {
            return;
        }
        SoundManager.playDiceRoll(selected.size);
        setOwn(own.map((value, i) => (selected.has(i) ? rollDie() : value)));
        setRerolled(new Set([...rerolled, ...selected]));
        setSelected(new Set());
    };

    const toggleSelected = (position: number) => {
        if (rerolled.has(position)) {
            return;
        }
        const next = new Set(selected);
        if (next.has(position)) {
            next.delete(position);
        } else {
            next.add(position);
        }
        setSelected(next);
    };

    // Before the roll a die beyond the second buys it and the ones before it, or gives them back
    const handleOwnClick = (index: number) => {
        if (hasRolled) {
            if (own[index] !== '?') {
                toggleSelected(index);
            }
            return;
        }
        if (index < BASE_DICE) {
            return;
        }
        const wanted = index - BASE_DICE + 1;
        setBought(bought >= wanted ? wanted - 1 : wanted);
    };

    const ownLabel = (index: number) => {
        if (!hasRolled) {
            return index >= BASE_DICE ? `${index - 1} ${t('ap')}` : '';
        }
        return selected.has(index) ? '↻' : '';
    };

    const openDamage = () => {
        if (!weapon) {
            return;
        }
        settleGain();
        open<Omit<NpcDamagePopupProps, 'onClose'>>(NpcDamagePopup, {
            weapon,
            meleeBonus: preset ? getNpcStats(preset).meleeBonus : 0,
        });
    };

    const attributes = preset ? getNpcAttributes(preset.kind) : [];
    const skills = preset ? getNpcSkills(preset.kind) : [];

    return (
        <BasePopup
            title={weapon ? getWeaponLabel(weapon, t) : t('combatNpcTest')}
            onClose={onClose}
            beforeClose={() => {
                settleGain();
                return true;
            }}
            footerChildren={
                <>
                    <Button
                        variant="primary"
                        grow
                        onClick={handleRoll}
                        disabled={hasRolled && selected.size === 0}
                    >
                        {t(hasRolled ? 'reroll' : 'roll')}
                    </Button>
                    {weapon && (
                        <Button variant="primary" grow onClick={openDamage} disabled={!hasRolled}>
                            {t('damage')}
                        </Button>
                    )}
                </>
            }
        >
            {presets.length > 0 && (
                <div className="row l-distributed l-lastSmall">
                    <span>{t('combatNpc')}</span>
                    <select
                        value={presetId}
                        disabled={hasRolled}
                        onChange={e => choosePreset(e.target.value)}
                        aria-label={t('combatNpc')}
                    >
                        <option value="">{t('combatNoPreset')}</option>
                        {presets.map(p => (
                            <option key={p.id} value={p.id}>
                                {p.name || t('combatUnnamedNpc')}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {preset ? (
                <div className="row combat-roll__selects">
                    <select
                        value={test.attribute}
                        disabled={hasRolled}
                        onChange={e => setTest({ ...test, attribute: e.target.value as never })}
                        aria-label={t('special')}
                    >
                        {attributes.map(id => (
                            <option key={id} value={id}>
                                {t(id)}
                            </option>
                        ))}
                    </select>
                    <select
                        value={test.skill}
                        disabled={hasRolled}
                        onChange={e => setTest({ ...test, skill: e.target.value as never })}
                        aria-label={t('skills')}
                    >
                        {skills.map(id => (
                            <option key={id} value={id}>
                                {t(id)}
                            </option>
                        ))}
                    </select>
                </div>
            ) : (
                <>
                    <div className="row l-distributed l-lastSmall">
                        <span>{t('combatTargetNumber')}</span>
                        <Stepper
                            label={t('combatTargetNumber')}
                            value={manualTarget}
                            min={1}
                            max={30}
                            onChange={setManualTarget}
                        />
                    </div>
                    <div className="row l-distributed l-lastSmall">
                        <span>{t('combatCritUpTo')}</span>
                        <Stepper
                            label={t('combatCritUpTo')}
                            value={manualCrit}
                            min={1}
                            max={10}
                            onChange={setManualCrit}
                        />
                    </div>
                </>
            )}

            <hr />

            <div className="stack no-gap">
                <span className="h2">{t('rollTargetNumber', { value: targetNumber })}</span>
                {npcTest && (
                    <span className="h5">
                        {t(test.skill)} {npcTest.skillValue} + {t(test.attribute)}{' '}
                        {npcTest.attributeValue}
                    </span>
                )}
                {npcTest?.unavailable && (
                    <span className="h5 text-warning">{t('combatNoGuns')}</span>
                )}
                <span className="h5">
                    <span className="d20-popup__critical">
                        {t('rollCritical', { value: critMax })}
                    </span>
                    {' · '}
                    <span className="d20-popup__complication">
                        {t('rollComplication', { value: complicationFrom })}
                    </span>
                </span>
            </div>

            <hr />

            <div className="d20-popup__dice-area">
                <div className="row d20-popup__dice">
                    {own.map((value, index) =>
                        hasRolled && value === '?' ? null : (
                            // eslint-disable-next-line react/no-array-index-key -- a die is its position
                            <div key={index} className="d20-popup__die">
                                <D20Dice
                                    value={value}
                                    displayValue={
                                        !hasRolled && index >= BASE_DICE + bought ? '+' : undefined
                                    }
                                    minComplication={complicationFrom}
                                    maxCritical={critMax}
                                    isActive={
                                        hasRolled ? selected.has(index) : index < BASE_DICE + bought
                                    }
                                    isRerolled={rerolled.has(index)}
                                    onClick={() => handleOwnClick(index)}
                                    biggerDie={index < BASE_DICE}
                                />
                                <span className="d20-popup__die-label">{ownLabel(index)}</span>
                            </div>
                        ),
                    )}
                </div>
            </div>

            <div className="row l-distributed l-lastSmall">
                <span>{t('difficulty')}</span>
                <Stepper
                    label={t('difficulty')}
                    value={difficulty ?? -1}
                    min={-1}
                    max={MAX_DIFFICULTY}
                    display={difficulty ?? '–'}
                    onChange={next => setDifficulty(next < 0 ? null : next)}
                />
            </div>
            <div className="dice-popup__costs d20-popup__costs dice-popup__costs--close">
                <div className="row dice-popup__cost-row">
                    <span>{t('overseerAP')}:</span>
                    <span
                        className={
                            !hasRolled && apCost > pool.available ? 'text-warning' : undefined
                        }
                    >
                        {apCost}
                        {` / ${pool.available}`}
                    </span>
                </div>
            </div>

            <hr />

            <div className="stack no-gap">
                <span className="h3">
                    {t('successes')}: {hasRolled ? successes : '?'}
                    {hasRolled && difficulty !== null && (
                        <> · {t(isSuccess ? 'rollSucceeded' : 'rollFailed')}</>
                    )}
                </span>
                {complications > 0 && (
                    <span className="h5 d20-popup__complication">
                        {t('combatComplications', { count: complications })}
                    </span>
                )}
                {apGained > 0 && (
                    <span className="h5">
                        +{apGained} {t('overseerAP')}
                    </span>
                )}
            </div>
        </BasePopup>
    );
}

export default NpcRollPopup;
