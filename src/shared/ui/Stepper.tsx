import React, { useEffect, useRef } from 'react';
import Button from '@/shared/ui/Button.tsx';
import './Stepper.css';

/** null, undefined and false render nothing; 0 is a value */
const isShown = (node: React.ReactNode) => node !== null && node !== undefined && node !== false;

interface StepperProps {
    value: number;
    /** next value and the step that produced it (use the delta for updater-style writes) */
    onChange: (next: number, delta: number) => void;
    min?: number | undefined;
    max?: number | undefined;
    /** Accessible name of the value */
    label: string;
    /** Shown after the value, e.g. "/ 6" */
    suffix?: React.ReactNode | undefined;
    /** Text shown instead of the number (e.g. "-" for zero) */
    display?: React.ReactNode | undefined;
    /** Big value, for a control that is the whole point of its popup */
    large?: boolean | undefined;
}

const HOLD_DELAY = 400;
const REPEAT_EVERY = 90;

/** − value + control. Holding a button repeats the step; the buttons disable at min and max. */
function Stepper({
    value,
    onChange,
    min = -Infinity,
    max = Infinity,
    label,
    suffix,
    display,
    large = false,
}: Readonly<StepperProps>) {
    const valueRef = useRef(value);
    valueRef.current = value;
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const timers = useRef<{
        hold?: ReturnType<typeof setTimeout>;
        repeat?: ReturnType<typeof setInterval>;
    }>({});
    const repeated = useRef(false);

    const stop = () => {
        clearTimeout(timers.current.hold);
        clearInterval(timers.current.repeat);
        timers.current = {};
    };
    useEffect(() => stop, []);

    const apply = (delta: number) => {
        const next = Math.min(max, Math.max(min, valueRef.current + delta));
        if (next !== valueRef.current) {
            const applied = next - valueRef.current;
            valueRef.current = next;
            onChangeRef.current(next, applied);
        }
    };

    const holdHandlers = (delta: number) => ({
        onPointerDown: (e: React.PointerEvent) => {
            if (e.button !== 0) {
                return;
            }
            repeated.current = false;
            timers.current.hold = setTimeout(() => {
                repeated.current = true;
                timers.current.repeat = setInterval(() => apply(delta), REPEAT_EVERY);
            }, HOLD_DELAY);
        },
        onPointerUp: stop,
        onPointerLeave: stop,
        onPointerCancel: stop,
        onClick: () => {
            if (!repeated.current) {
                apply(delta);
            }
            repeated.current = false;
        },
    });

    return (
        <div className={`stepper${large ? ' stepper--large' : ''}`} role="group" aria-label={label}>
            <Button
                square
                size="s"
                aria-label={`- ${label}`}
                disabled={value <= min}
                {...holdHandlers(-1)}
            >
                −
            </Button>
            <span className="stepper__value" aria-live="polite">
                {display ?? value}
                {isShown(suffix) && <span className="stepper__suffix"> {suffix}</span>}
            </span>
            <Button
                square
                size="s"
                aria-label={`+ ${label}`}
                disabled={value >= max}
                {...holdHandlers(1)}
            >
                +
            </Button>
        </div>
    );
}

export default Stepper;
