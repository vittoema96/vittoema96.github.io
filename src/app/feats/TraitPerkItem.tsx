import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PerkArt } from './PerkArt.tsx';
import './TraitPerkItem.css';
import ListRow from '@/shared/ui/ListRow.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import { useLongPress } from '@/shared/hooks/useLongPress.ts';

interface TraitPerkItemProps {
    id: string;
    /** Shown instead of the full name (the part of a grouped origin trait) */
    label?: string | undefined;
    rank?: number; // How many times it is taken (perks and repeatable traits)
    isFixed?: boolean;
    isImplemented?: boolean;
    onDeleteAll?: () => void; // Removes every copy of this item
    onDeleteOne?: () => void; // Removes a single copy of this item
    actionButton?:
        | {
              label: string;
              onClick: () => void;
          }
        | undefined;
}

/**
 * Unified component for displaying traits and perks with consistent UI
 * - Compact row display with name and implementation status
 * - A rank above 1 is shown as a "×2" badge
 * - Click to expand/collapse description
 * - Long press opens the actions: cancel and delete (all copies).
 *   With rank above 1, one line per copy appears below, each with its own delete.
 * - Optional action button for perks
 */
function TraitPerkItem({
    id,
    label,
    rank = 1,
    isFixed = false,
    isImplemented = true,
    onDeleteAll,
    onDeleteOne,
    actionButton,
}: Readonly<TraitPerkItemProps>) {
    const { t } = useTranslation();
    const [isExpanded, setIsExpanded] = useState(false);
    const [showActionButtons, setShowActionButtons] = useState(false);

    const toggleExpanded = () => setIsExpanded(!isExpanded);

    // Long press opens the actions (only for entries that can be removed)
    const canDelete = !isFixed && !!(onDeleteAll || onDeleteOne);
    const longPress = useLongPress(() => {
        if (canDelete) {
            setShowActionButtons(true);
        }
    });

    const handleCancel = () => {
        setShowActionButtons(false);
    };

    const handleDeleteAll = () => {
        if (onDeleteAll) {
            onDeleteAll();
            setShowActionButtons(false);
        }
    };

    // Keeps the actions open while copies remain, so several can be removed in a row
    const handleDeleteOne = () => {
        onDeleteOne?.();
    };

    // Check what content is available
    const hasDescription = t(id + 'Description') !== id + 'Description';
    const hasBenefit = t(id + 'Benefit') !== id + 'Benefit';
    const hasPenalty = t(id + 'Penalty') !== id + 'Penalty';

    // Determine display mode:
    // - If has both Benefit and Penalty: show as benefit/penalty structure
    // - Otherwise: show as simple description (from Description or Benefit)
    const showAsBenefitPenalty = hasBenefit && hasPenalty;
    const showAsDescription = !showAsBenefitPenalty;

    // Partly automated entries have a "<id>Partial" text (data/sources/character-features/partialFeats.json)
    const partialNote = t(id + 'Partial');
    const isPartial = partialNote !== id + 'Partial';

    const showInstances = showActionButtons && rank > 1 && !!onDeleteOne;
    const nameClass = [
        'trait-perk-item__name-label',
        !isImplemented && 'trait-perk-item__name-label--disabled',
        isImplemented && isPartial && 'trait-perk-item__name-label--partial',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <ListRow
            className="trait-perk-item"
            {...longPress}
            onSelect={showActionButtons ? undefined : toggleExpanded}
            title={
                <>
                    <span className={nameClass}>{label ?? t(id)}</span>
                    {rank > 1 && <span className="trait-perk-item__rank">×{rank}</span>}
                </>
            }
            trailing={
                showActionButtons ? (
                    <>
                        <IconButton
                            variant="ghost"
                            icon="fas fa-xmark"
                            label={t('cancel')}
                            onClick={handleCancel}
                        />
                        {onDeleteAll && (
                            <IconButton
                                variant="danger"
                                icon="fas fa-trash"
                                label={t('delete')}
                                onClick={handleDeleteAll}
                            />
                        )}
                    </>
                ) : (
                    <>
                        {actionButton && (
                            <IconButton
                                className="perk-action-button"
                                icon="fas fa-play"
                                label={t(actionButton.label)}
                                onClick={actionButton.onClick}
                            />
                        )}
                        {/* Last, after the action; the row itself is the keyboard toggle */}
                        <i
                            className={`fas fa-chevron-${isExpanded ? 'up' : 'down'} trait-perk-item__chevron`}
                            aria-hidden="true"
                            onClick={toggleExpanded}
                        />
                    </>
                )
            }
        >
            {/* One line per copy, each with its own delete */}
            {showInstances && (
                <div className="trait-perk-item__instances">
                    {Array.from({ length: rank }, (_, index) => (
                        <div key={index} className="trait-perk-item__instance">
                            <span>{t(id)}</span>
                            <IconButton
                                variant="danger"
                                size="s"
                                icon="fas fa-trash"
                                label={t('delete')}
                                onClick={handleDeleteOne}
                            />
                        </div>
                    ))}
                </div>
            )}

            {isExpanded && (
                <div className="trait-perk-item__description">
                    {/* Perk artwork, floated so the text wraps around it */}
                    <PerkArt id={id} />
                    {showAsDescription && (
                        <p>{hasDescription ? t(id + 'Description') : t(id + 'Benefit')}</p>
                    )}

                    {/* Benefit/Penalty structure (traits with both) */}
                    {showAsBenefitPenalty && (
                        <>
                            <div className="trait-perk-item__benefit">
                                <strong className="trait-perk-item__benefit-label">
                                    + {t('benefit')}:
                                </strong>{' '}
                                {t(id + 'Benefit')}
                            </div>
                            <div className="trait-perk-item__penalty">
                                <strong className="trait-perk-item__penalty-label">
                                    - {t('penalty')}:
                                </strong>{' '}
                                {t(id + 'Penalty')}
                            </div>
                        </>
                    )}

                    {/* Not implemented: the player has to apply the rules */}
                    {!isImplemented && (
                        <div className="trait-perk-item__disclaimer">
                            {t('unimplementedDisclaimer')}
                        </div>
                    )}

                    {/* Partly implemented: says what the player still has to apply */}
                    {isImplemented && isPartial && (
                        <div className="trait-perk-item__disclaimer">{partialNote}</div>
                    )}
                </div>
            )}
        </ListRow>
    );
}

export default TraitPerkItem;
