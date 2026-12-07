import React from 'react';
import './Field.css';

interface FieldProps {
    label: React.ReactNode;
    /** id of the control, so the label focuses it */
    htmlFor?: string | undefined;
    /** inline: label left of the control (in a FormGrid); stacked: label above */
    layout?: 'inline' | 'stacked' | undefined;
    /** Align the label to the top of a tall control (textarea) */
    alignTop?: boolean | undefined;
    /** Span every column of a FormGrid */
    fullWidth?: boolean | undefined;
    children: React.ReactNode;
}

/** Label + control. Controls inside take the full width of their column. */
export function Field({
    label,
    htmlFor,
    layout = 'inline',
    alignTop = false,
    fullWidth = false,
    children,
}: Readonly<FieldProps>) {
    const classes = [
        'field',
        `field--${layout}`,
        alignTop && 'field--top',
        fullWidth && 'field--full',
    ].filter(Boolean);
    return (
        <div className={classes.join(' ')}>
            <label className="field__label" htmlFor={htmlFor}>
                {label}
            </label>
            <div className="field__control">{children}</div>
        </div>
    );
}

/** Two-column grid (labels | controls) for inline Fields; stacked Fields span both columns. */
export function FormGrid({
    children,
    columns,
}: Readonly<{ children: React.ReactNode; columns?: 1 | 2 | undefined }>) {
    return <div className={`form-grid${columns === 2 ? ' form-grid--2' : ''}`}>{children}</div>;
}
