export interface DiceProps {
    value: number | '?';
    isActive: boolean;
    isRerolled: boolean;
    onClick?: (() => void) | undefined;
}

export function BaseDice({
    value,
    displayValue,
    baseClass,
    getClassFromValue,
    isActive,
    isRerolled,
    extraStyle,
    onClick,
}: Readonly<
    DiceProps & {
        displayValue?: string;
        baseClass: string;
        getClassFromValue: (index: number | '?') => string;
        extraStyle?: Record<string, any> | undefined;
    }
>) {
    return (
        <button
            className={`${baseClass} dice ${getClassFromValue(value)} ${isActive ? 'active' : ''} ${isRerolled ? 'rerolled' : ''}`}
            onClick={onClick}
            style={extraStyle ?? {}}
        >
            {displayValue ?? value}
        </button>
    );
}

export function D20Dice({
    value,
    displayValue,
    isActive,
    isRerolled,
    minComplication = 20,
    maxCritical = 1,
    biggerDie = true,
    onClick,
}: Readonly<
    DiceProps & {
        /** Shown in place of the value, e.g. '+' on a die that can be bought. */
        displayValue?: string | undefined;
        minComplication?: number;
        maxCritical?: number;
        biggerDie?: boolean;
    }
>) {
    const getDiceClass = (val: number | '?') => {
        if (val === '?') {
            return '';
        }
        if (val >= minComplication) {
            return 'roll-complication'; // Critical fail
        } else if (val <= maxCritical) {
            return 'roll-crit'; // Critical hit
        }
        return '';
    };
    return (
        <BaseDice
            value={value}
            {...(displayValue === undefined ? {} : { displayValue })}
            baseClass={'d20-dice'}
            getClassFromValue={getDiceClass}
            isActive={isActive}
            isRerolled={isRerolled}
            // Sized, not scaled: a transform keeps the full size in the layout and spaces dice unevenly
            extraStyle={biggerDie ? {} : { minWidth: '2.4rem', fontSize: '1.2rem' }}
            onClick={onClick}
        />
    );
}

export const getFaceClass = (value: number | '?') => {
    switch (value) {
        case 1:
            return 'd6-face-damage1';
        case 2:
            return 'd6-face-damage2';
        case 3:
        case 4:
            return 'd6-face-effect';
        case 5:
        case 6:
            return 'd6-face-blank';
        default:
            return '';
    }
};
export function D6Dice({
    value,
    displayValue,
    isActive,
    isRerolled,
    onClick,
}: Readonly<
    DiceProps & {
        /** Shown in place of the face, e.g. '+' on a die that can be bought. */
        displayValue?: string | undefined;
    }
>) {
    return (
        <BaseDice
            value={value}
            displayValue={displayValue ?? (value === '?' ? '?' : '')}
            baseClass={'d6-dice'}
            getClassFromValue={getFaceClass}
            isActive={isActive}
            isRerolled={isRerolled}
            onClick={onClick}
        />
    );
}
