interface OptionStripProps<T extends string> {
    /** Accessible name of the choice. */
    label: string;
    options: readonly {
        id: T;
        text: string;
        /** Full name, when `text` is shortened. */
        name?: string;
    }[];
    value: T;
    onChange: (id: T) => void;
    /** Smaller cells, only as wide as their text, for a choice that rarely changes. */
    small?: boolean;
}

/** A few choices side by side in equal cells, one tap each: the dice popups' alternative to a select. */
function OptionStrip<T extends string>({
    label,
    options,
    value,
    onChange,
    small = false,
}: Readonly<OptionStripProps<T>>) {
    return (
        <div
            className={small ? 'option-strip option-strip--small' : 'option-strip'}
            role="group"
            aria-label={label}
        >
            {options.map(({ id, text, name }) => (
                <button
                    key={id}
                    type="button"
                    className="option-strip__option"
                    aria-label={name}
                    aria-pressed={id === value}
                    onClick={() => onChange(id)}
                >
                    {text}
                </button>
            ))}
        </div>
    );
}

export default OptionStrip;
