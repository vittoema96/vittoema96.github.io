import React from 'react';
import './DeltaNumberInput.css';

/** '' or a sign alone keep the base value; '+n'/'-n' are relative to it; clamped to min/max. */
export function resolveNumber(raw: string, baseVal: number, minVal = 0, maxVal = Infinity): number {
    let value: number;
    if (['', '+', '-', '.'].includes(raw)) {
        value = baseVal;
    } else if (/^\d/.test(raw)) {
        value = Number(raw);
    } else {
        // Starts with '+' or '-' -> relative delta from baseVal
        value = baseVal + Number(raw);
    }
    return Math.max(minVal, Math.min(value, maxVal));
}

interface DeltaInputProps {
    value: string;
    baseValue: number;
    min?: number | undefined;
    max?: number | undefined;
    className?: string | undefined;
    /** Narrow box for 1–3 digit values (HP, rads, luck) */
    compact?: boolean | undefined;
    title?: string | undefined;
    onChangeValue: (val: string) => void;
}

/**
 * Number input that also takes a relative change: typing "+3" or "-2" adds to the base value.
 * On focus it shows the pending change, on blur the resolved value.
 */
function DeltaNumberInput({
    value,
    baseValue,
    min = 0,
    max = Infinity,
    className,
    compact = false,
    title,
    onChangeValue,
}: Readonly<DeltaInputProps>) {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const normalized = e.target.value.replace(/^ /, '+');
        // Allow leading '+' or '-' followed by digits only
        const filtered = normalized.replace(/(?!^[+-])\D/g, '');
        onChangeValue(filtered);
    };

    const handleFocus = () => {
        const resolved = resolveNumber(value, baseValue, min, max);
        const delta = resolved - baseValue;
        onChangeValue(delta !== 0 ? `${delta > 0 ? '+' : ''}${delta}` : `${baseValue}`);
    };

    const handleBlur = () => {
        const resolved = resolveNumber(value, baseValue, min, max);
        onChangeValue(`${resolved}`);
    };

    return (
        <input
            type="text"
            inputMode="numeric"
            className={['delta-input', compact && 'delta-input--compact', className]
                .filter(Boolean)
                .join(' ')}
            value={value}
            title={title}
            onChange={handleChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
        />
    );
}

export default DeltaNumberInput;
