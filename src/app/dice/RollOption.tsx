import React from 'react';
import { useTranslation } from 'react-i18next';
import type { RollOptionEffect } from '@/features/character/feats/rollOptions.ts';

interface RollOptionProps {
    label: string;
    /** What ticking it changes (or changed). */
    effect?: RollOptionEffect | undefined;
    /** Shown before the effect: the chosen hit location. */
    note?: string | undefined;
    /** What makes the option unavailable: the row is crossed out and says so. */
    blockedBy?: string | undefined;
    checked: boolean;
    disabled?: boolean | undefined;
    title?: string | undefined;
    onChange: (checked: boolean) => void;
    /** A control under the row (the hit location picker). */
    children?: React.ReactNode | undefined;
}

/** One row of the d20 popup: a checkbox, what it stands for and what it gives. */
function RollOption({
    label,
    effect,
    note,
    blockedBy,
    checked,
    disabled = false,
    title,
    onChange,
    children,
}: Readonly<RollOptionProps>) {
    const { t } = useTranslation();
    const signed = (value: number) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);
    const parts = [
        ...(note ? [note] : []),
        ...(effect && effect.rerolls > 0 ? [t('rollOptionReroll', { dice: effect.rerolls })] : []),
        ...(effect && effect.difficulty !== 0
            ? [t('rollOptionDifficulty', { value: signed(effect.difficulty) })]
            : []),
        ...(effect && effect.damageDice > 0
            ? [t('rollOptionDamageDice', { dice: effect.damageDice })]
            : []),
        ...(effect?.gained ?? []).map(({ id, rank }) => (rank ? `${t(id)} +${rank}` : t(id))),
    ];

    return (
        <div className={`roll-option${blockedBy ? ' roll-option--blocked' : ''}`} title={title}>
            <label className="roll-option__main">
                <input
                    type="checkbox"
                    className="roll-option__box"
                    checked={checked}
                    disabled={disabled || blockedBy !== undefined}
                    onChange={e => onChange(e.target.checked)}
                />
                <span>{label}</span>
            </label>
            <span className="roll-option__effect">
                {blockedBy
                    ? t('rollOptionBlocked', { reason: blockedBy })
                    : parts.join(' · ') || t('rollOptionNoEffect')}
            </span>
            {children}
        </div>
    );
}

export default RollOption;
