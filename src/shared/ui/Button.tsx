import React from 'react';
import './Button.css';

export type ButtonVariant = 'primary' | 'secondary' | 'cancel' | 'danger' | 'ghost';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    /** primary: the main action (filled); secondary: default; cancel: close; danger: destructive; ghost: no frame */
    variant?: ButtonVariant | undefined;
    size?: 'm' | 's' | undefined;
    /** Square button sized for one icon */
    square?: boolean | undefined;
    /** Take the free space in a row (popup footers) */
    grow?: boolean | undefined;
    active?: boolean | undefined;
}

export function buttonClassName({
    variant = 'secondary',
    size = 'm',
    square = false,
    grow = false,
    active = false,
    className,
}: Pick<ButtonProps, 'variant' | 'size' | 'square' | 'grow' | 'active' | 'className'>): string {
    return [
        'btn',
        `btn--${variant}`,
        size === 's' && 'btn--s',
        square && 'btn--square',
        grow && 'btn--grow',
        active && 'active',
        className,
    ]
        .filter(Boolean)
        .join(' ');
}

function Button({
    variant,
    size,
    square,
    grow,
    active,
    className,
    type = 'button',
    ...rest
}: Readonly<ButtonProps>) {
    return (
        <button
            type={type}
            className={buttonClassName({ variant, size, square, grow, active, className })}
            {...rest}
        />
    );
}

export default Button;
