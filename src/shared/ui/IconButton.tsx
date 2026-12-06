import React from 'react';
import Button, { type ButtonProps } from '@/shared/ui/Button.tsx';

interface IconButtonProps extends Omit<ButtonProps, 'square' | 'children'> {
    /** Font Awesome classes, e.g. "fas fa-trash"; or pass children for an image or glyph */
    icon?: string | undefined;
    /** Accessible name, also shown as tooltip */
    label: string;
    children?: React.ReactNode | undefined;
}

/** Square button with one icon and an accessible label. */
function IconButton({ icon, label, children, ...rest }: Readonly<IconButtonProps>) {
    return (
        <Button square aria-label={label} title={label} {...rest}>
            {icon ? <i className={icon} aria-hidden="true" /> : children}
        </Button>
    );
}

export default IconButton;
