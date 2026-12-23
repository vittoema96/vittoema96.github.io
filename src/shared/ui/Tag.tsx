/**
 * Simple Tag component - just renders a tag span
 * Tooltip functionality is handled globally by TooltipContext
 */
import React from 'react';

interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
    children: React.ReactNode;
    tooltipId?: string;
    /** Tooltip already resolved; when set it is shown instead of t(tooltipId) */
    tooltipText?: string | undefined;
    isEmpty?: boolean;
    color?: string;
}

function Tag({
    children,
    tooltipId,
    tooltipText,
    color = undefined,
    isEmpty = false,
    className = '',
    ...props
}: Readonly<TagProps>) {
    return (
        <button
            className={'tag ' + className}
            data-tooltip-id={tooltipId}
            data-tooltip-text={tooltipText}
            style={{
                backgroundColor:
                    color ?? (isEmpty ? 'var(--button-background)' : 'var(--primary-color)'),
                color: isEmpty ? 'var(--primary-color)' : 'var(--secondary-color)',
            }}
            {...props}
        >
            {children}
        </button>
    );
}

export default Tag;
