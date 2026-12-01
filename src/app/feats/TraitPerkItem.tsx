import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PerkArt } from './PerkArt.tsx';

interface TraitPerkItemProps {
    id: string;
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
 * - A rank above 1 is shown as "Lv2" (perks) or "×2" (traits)
 * - Click to expand/collapse description
 * - Long press opens the actions: cancel and delete (all copies).
 *   With rank above 1, one line per copy appears below, each with its own delete.
 * - Optional action button for perks
 */
function TraitPerkItem({
    id,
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

    // Long press handling
    const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const handlePressStart = () => {
        if (!isFixed && (onDeleteAll || onDeleteOne)) {
            // 500ms long press
            longPressTimerRef.current = setTimeout(() => {
                setShowActionButtons(true);
            }, 500);
        }
    };

    const handlePressEnd = () => {
        if (longPressTimerRef.current) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
        }
    };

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

    const rankSuffix = rank > 1 ? ` [${rank}]` : '';
    const showInstances = showActionButtons && rank > 1 && !!onDeleteOne;

    return (
        <div className="inventory-row trait-perk-item">
            {/* Header - Always Visible */}
            <div className="inventory-row__header">
                {/* Clickable area for expand/collapse */}
                <div
                    className={`trait-perk-item__clickable${showActionButtons ? ' trait-perk-item__clickable--actions' : ''}`}
                    onClick={showActionButtons ? undefined : toggleExpanded}
                    onMouseDown={handlePressStart}
                    onMouseUp={handlePressEnd}
                    onMouseLeave={handlePressEnd}
                    onTouchStart={handlePressStart}
                    onTouchEnd={handlePressEnd}
                >
                    <div className="inventory-row__info trait-perk-item__info">
                        <div className="inventory-row__name trait-perk-item__name">
                            {/* Name */}
                            <span
                                className={`trait-perk-item__name-label${isImplemented ? '' : ' trait-perk-item__name-label--disabled'}${isImplemented && isPartial ? ' trait-perk-item__name-label--partial' : ''}`}
                            >
                                {t(id)}
                                {rankSuffix}
                            </span>
                        </div>
                    </div>

                    {/* Action button (for feats/actions with a shortcut) */}
                    {actionButton && !showActionButtons && (
                        <button
                            className="perk-action-button"
                            onClick={e => {
                                e.stopPropagation();
                                actionButton.onClick();
                            }}
                            title={t(actionButton.label)}
                        >
                            <i className="fas fa-play"></i>
                        </button>
                    )}

                    {/* Expand/Collapse indicator (only when not in action mode) */}
                    {!showActionButtons && (
                        <div className="inventory-row__expand trait-perk-item__expand">
                            <i className={`fas fa-chevron-${isExpanded ? 'up' : 'down'}`}></i>
                        </div>
                    )}
                </div>

                {/* Right side buttons - always visible */}
                <div className="trait-perk-item__actions">
                    {/* Action mode buttons (cancel/delete all) */}
                    {showActionButtons && (
                        <>
                            <button
                                onClick={handleCancel}
                                className="trait-perk-item__button"
                                title={t('cancel')}
                            >
                                <i className="fas fa-times"></i>
                            </button>
                            {onDeleteAll && (
                                <button
                                    onClick={handleDeleteAll}
                                    className="trait-perk-item__button trait-perk-item__button--delete"
                                    title={t('delete')}
                                >
                                    <i className="fas fa-trash"></i>
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Dropdown: one line per copy, each with its own delete */}
            {showInstances && (
                <div className="trait-perk-item__instances">
                    {Array.from({ length: rank }, (_, index) => (
                        <div key={index} className="trait-perk-item__instance">
                            <span>{t(id)}</span>
                            <button
                                onClick={handleDeleteOne}
                                className="trait-perk-item__button trait-perk-item__button--delete"
                                title={t('delete')}
                            >
                                <i className="fas fa-trash"></i>
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {/* Expanded Content - Description */}
            {isExpanded && (
                <div className="card-content card-content--compact trait-perk-item__description">
                    {/* Perk artwork, floated so the text wraps around it */}
                    <PerkArt id={id} />
                    {/* Display as simple description */}
                    {showAsDescription && (
                        <p>{hasDescription ? t(id + 'Description') : t(id + 'Benefit')}</p>
                    )}

                    {/* Display as Benefit/Penalty structure (traits with both) */}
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
        </div>
    );
}

export default TraitPerkItem;
