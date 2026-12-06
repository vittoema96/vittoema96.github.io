import React from 'react';
import './ListRow.css';

/** null, undefined and false render nothing; 0 is a value */
const isShown = (node: React.ReactNode) => node !== null && node !== undefined && node !== false;

interface ListRowProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title' | 'onClick'> {
    /** Leading mark: item icon, radio, status dot, perk art */
    lead?: React.ReactNode | undefined;
    title: React.ReactNode;
    /** One muted line under the title */
    subtitle?: React.ReactNode | undefined;
    /** Small marks right of the text: quantity, rank, cost, lock */
    badges?: React.ReactNode | undefined;
    /** Buttons at the end of the row, outside the clickable area */
    trailing?: React.ReactNode | undefined;
    selected?: boolean | undefined;
    disabled?: boolean | undefined;
    /** Makes the main area (lead, text, badges) a button */
    onSelect?: (() => void) | undefined;
    /** ARIA role of the main area when clickable (radio for single choice lists) */
    selectRole?: 'button' | 'radio' | undefined;
    /** Content under the row, full width (expanded details, rank instances) */
    children?: React.ReactNode | undefined;
    /** Layer over the whole row (long-press actions) */
    overlay?: React.ReactNode | undefined;
}

/**
 * The one list row: lead, title and subtitle, badges, trailing actions, optional content below.
 * Used by the inventory, perk and trait lists, the perk picker, party members and save slots.
 */
const ListRow = React.forwardRef<HTMLDivElement, ListRowProps>(function ListRow(
    {
        lead,
        title,
        subtitle,
        badges,
        trailing,
        selected = false,
        disabled = false,
        onSelect,
        selectRole = 'button',
        children,
        overlay,
        className,
        ...rest
    },
    ref,
) {
    const clickable = !!onSelect && !disabled;
    const mainProps = clickable
        ? {
              role: selectRole,
              tabIndex: 0,
              'aria-checked': selectRole === 'radio' ? selected : undefined,
              'aria-pressed': selectRole === 'button' ? selected : undefined,
              onClick: onSelect,
              onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect();
                  }
              },
          }
        : {};

    return (
        <div
            ref={ref}
            className={[
                'list-row',
                selected && 'is-selected',
                disabled && 'is-disabled',
                clickable && 'is-clickable',
                className,
            ]
                .filter(Boolean)
                .join(' ')}
            {...rest}
        >
            <div className="list-row__header">
                <div className="list-row__main" {...mainProps}>
                    {isShown(lead) && <span className="list-row__lead">{lead}</span>}
                    <span className="list-row__text">
                        <span className="list-row__title">{title}</span>
                        {isShown(subtitle) && subtitle !== '' && (
                            <span className="list-row__subtitle">{subtitle}</span>
                        )}
                    </span>
                    {isShown(badges) && <span className="list-row__badges">{badges}</span>}
                </div>
                {isShown(trailing) && <div className="list-row__trailing">{trailing}</div>}
            </div>
            {isShown(children) && <div className="list-row__content">{children}</div>}
            {overlay}
        </div>
    );
});

export default ListRow;
