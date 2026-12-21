import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CharacterItem, CustomItem, RollerType } from '@/features/character/model/types.ts';
import { getCompanionAttackSkill } from '@/features/character/companions.ts';
import {
    canEquipApparel,
    getSkillForWeaponCategory,
    getSpecialForWeaponCategory,
} from '@/features/character/calculations/equipment.ts';
import { FitText } from '@/shared/ui/FitText.tsx';
import Tag from '@/shared/ui/Tag.tsx';
import Button from '@/shared/ui/Button.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import CloseButton from '@/shared/ui/CloseButton.tsx';
import { formatWeight } from '@/shared/utils/weight.ts';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useWeightUnit } from '@/app/settings/useWeightUnit.ts';
import { useInventoryActions } from '@/app/inventory/useInventoryActions.ts';
import { ItemView, useItemView } from '@/app/inventory/cards/itemView.ts';
import WeaponContent from '@/app/inventory/cards/WeaponContent.tsx';
import ApparelContent from '@/app/inventory/cards/ApparelContent.tsx';
import AidContent from '@/app/inventory/cards/AidContent.tsx';
import OtherContent from '@/app/inventory/cards/OtherContent.tsx';
import ArmorPieceControls from '@/app/character/ArmorPieceControls.tsx';
import { getArmorPieceStatus } from '@/features/item/powerArmor.ts';

/** The large button of a card: attack, equip, read. */
interface PrimaryAction {
    icon: string;
    onClick: () => void;
    /** Drawn filled when true, outlined when false. */
    checked: boolean;
    disabled: boolean;
}

/** The primary action of the item's kind, if it has one. */
function usePrimaryAction(view: ItemView | null, roller: RollerType): PrimaryAction | undefined {
    const { character } = useCharacter();
    const { showD20Popup } = usePopup();
    const { equipItem, readRareBook, consumeItem } = useInventoryActions();

    switch (view?.kind) {
        case 'weapon': {
            const { item, data, stats } = view;
            if (roller === 'companion' && character.companion) {
                // The companion attacks with its own skill, without ammo
                return {
                    icon: 'attack',
                    onClick: () =>
                        showD20Popup({
                            skillId: getCompanionAttackSkill(character.companion!, data),
                            usingItem: item,
                            roller,
                        }),
                    checked: true,
                    disabled: false,
                };
            }
            return {
                icon: 'attack',
                onClick: () =>
                    showD20Popup({
                        skillId: getSkillForWeaponCategory(data.CATEGORY),
                        specialOverride: getSpecialForWeaponCategory(data.CATEGORY),
                        usingItem: item,
                    }),
                checked: stats.hasAmmo,
                disabled: !stats.hasAmmo,
                // TODO disabled for non origin compatible weapons
            };
        }
        case 'apparel': {
            const { item, data } = view;
            const equipped = Boolean(item.equipped);
            return {
                icon: 'armor',
                onClick: () => equipItem(item),
                checked: equipped,
                disabled:
                    (data.CATEGORY === 'robotPart' && character.origin.isRobot) ||
                    (!equipped &&
                        !canEquipApparel(data, {
                            origin: character.origin,
                            perks: character.perks,
                            traits: character.traits,
                        })),
            };
        }
        case 'other': {
            // Rare books are read: the copy is used up and its rare perk unlocked (once is enough)
            const { item, rareBook } = view;
            if (!rareBook) {
                return undefined;
            }
            return {
                icon: 'read',
                onClick: () => readRareBook(item),
                checked: !rareBook.unlocked,
                disabled: rareBook.unlocked,
            };
        }
        case 'aid': {
            // Using consumables is not implemented yet: the button is shown, disabled
            // Food and drinks are eaten, chems and misc (stimpak, repair kits) are used
            const { item, data } = view;
            const isMeal = data.CATEGORY === 'food' || data.CATEGORY === 'drinks';
            return {
                icon: isMeal ? 'consume' : 'use',
                onClick: () => consumeItem(item),
                checked: false,
                disabled: true,
            };
        }
        default:
            return undefined;
    }
}

function ItemCardBody({ view }: Readonly<{ view: ItemView }>) {
    switch (view.kind) {
        case 'weapon':
            return <WeaponContent stats={view.stats} />;
        case 'apparel':
            return <ApparelContent data={view.data} side={view.item.side} />;
        case 'aid':
            return <AidContent data={view.data} />;
        case 'other':
        case 'custom':
            return <OtherContent sections={view.sections} />;
    }
}

interface ItemCardProps {
    characterItem: CharacterItem | CustomItem;
    /** Off for previews: no primary action, description or modify buttons. */
    showActions?: boolean;
    /**
     * Preview of an item not owned yet (add popup): its action is choosing mods and legendary
     * effect, with the description button below.
     */
    onModify?: (() => void) | undefined;
    className?: string;
    /** Whose card it is: 'companion' for a companion's attacks (its own stats and roll). */
    roller?: RollerType;
}

/**
 * Card of one inventory item: header (name, cost, weight, rarity), the body of its kind,
 * the action buttons on the right, tags below and the description overlay.
 */
function ItemCard({
    characterItem,
    showActions = true,
    onModify,
    className = '',
    roller,
}: Readonly<ItemCardProps>) {
    const { t } = useTranslation();
    const { showModifyItemPopup, showCustomItemPopup } = usePopup();
    const weightUnit = useWeightUnit();
    const [showDescription, setShowDescription] = useState(false);

    const view = useItemView(characterItem, roller);
    // The Overseer's view of a sheet: only the description, no use, equip or edit
    const { readOnly } = useCharacter();
    const primaryAction = usePrimaryAction(view, roller);
    const canAct = showActions && !readOnly;

    if (!view) {
        return null;
    }

    // Text-only bodies already show the description
    const hasInfo = view.kind !== 'other' && view.kind !== 'custom';
    const modifyItem = canAct && view.isModdable && view.kind !== 'custom' ? view.item : undefined;
    // Custom items and custom weapons, apparel and aid are edited in place
    const editCustom =
        canAct &&
        (view.kind === 'custom' || ('definition' in characterItem && !!characterItem.definition));
    const shownAction = canAct ? primaryAction : undefined;
    const previewModify = readOnly ? undefined : onModify;
    const hasActions =
        !!previewModify || (showActions && (shownAction || hasInfo || modifyItem || editCustom));
    const toggleDescription = () => setShowDescription(shown => !shown);
    // HP of an owned Power Armor piece, worn or not (previews have no state)
    const armorPiece =
        showActions && view.kind === 'apparel' ? getArmorPieceStatus(view.item) : undefined;

    return (
        <div className={`card card--compact item-card item-card--${view.kind} ${className}`}>
            <div className="card-header card-header--compact">
                <div className="card-header__title">
                    {view.item.quantity > 1 && (
                        <span className="card-quantity">{view.item.quantity}x</span>
                    )}
                    <FitText wrap={true} minSize={10} maxSize={14}>
                        {view.name}
                    </FitText>
                </div>
                {/* A companion's attacks have no cost, weight or rarity */}
                {!roller && (
                    <div className="card-header__stats">
                        <div className="card-stat-icon" title={t('cost')}>
                            <i className="fas fa-coins"></i>
                            <span>{view.cost}</span>
                        </div>
                        <div className="card-stat-icon" title={t('weight')}>
                            <i className="fas fa-weight-hanging"></i>
                            <span>
                                {view.weight === '-' ? '-' : formatWeight(view.weight, weightUnit)}
                            </span>
                        </div>
                        <div className="card-stat-icon" title={t('rarity')}>
                            <i className="fas fa-star"></i>
                            <span>{view.rarity}</span>
                        </div>
                    </div>
                )}
            </div>

            <div className="card-content card-content--compact">
                <div
                    className={[
                        'item-card__main',
                        hasActions && 'item-card__main--actions',
                        previewModify && 'item-card__main--preview-actions',
                    ]
                        .filter(Boolean)
                        .join(' ')}
                >
                    <ItemCardBody view={view} />

                    {hasActions && (
                        <div className="card-content__buttons">
                            {shownAction && (
                                <Button
                                    variant={shownAction.checked ? 'primary' : 'secondary'}
                                    className="item-card__action"
                                    onClick={shownAction.onClick}
                                    disabled={shownAction.disabled}
                                    title={shownAction.icon}
                                >
                                    <div className="themed-svg" data-icon={shownAction.icon}></div>
                                </Button>
                            )}
                            {previewModify && (
                                <Button
                                    className="item-card__action item-card__action--preview"
                                    onClick={previewModify}
                                    title={t('modify')}
                                    aria-label={t('modify')}
                                >
                                    <i className="fas fa-wrench"></i>
                                </Button>
                            )}
                            <div className="card-content__buttons-row">
                                {hasInfo && (
                                    <IconButton
                                        size="s"
                                        grow
                                        icon="fas fa-info-circle"
                                        label={t('showDescription')}
                                        onClick={toggleDescription}
                                    />
                                )}
                                {modifyItem && (
                                    <IconButton
                                        size="s"
                                        grow
                                        icon="fas fa-wrench"
                                        label={t('modify')}
                                        onClick={() =>
                                            showModifyItemPopup({ characterItem: modifyItem })
                                        }
                                    />
                                )}
                                {editCustom && (
                                    <IconButton
                                        size="s"
                                        grow
                                        icon="fas fa-pen"
                                        label={t('modify')}
                                        onClick={() => showCustomItemPopup({ characterItem })}
                                    />
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {armorPiece && (
                    <>
                        <hr />
                        <ArmorPieceControls piece={armorPiece} compact />
                    </>
                )}

                {view.tags.length > 0 && (
                    <>
                        <hr />
                        <div className="tags-container">
                            {view.tags.map(tag => (
                                <Tag
                                    key={tag.key}
                                    tooltipId={tag.tooltipId}
                                    {...(tag.tooltipText ? { tooltipText: tag.tooltipText } : {})}
                                    {...(tag.isEmpty ? { isEmpty: true } : {})}
                                    {...(tag.color ? { color: tag.color } : {})}
                                >
                                    {tag.text}
                                </Tag>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {showDescription && (
                <div className="card-description-overlay" onClick={toggleDescription}>
                    <div
                        className="card-description-overlay__content"
                        onClick={e => e.stopPropagation()}
                    >
                        <CloseButton
                            className="card-description-overlay__close"
                            onClick={toggleDescription}
                        />
                        <div className="card-description-overlay__text">
                            <p>{view.description}</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default ItemCard;
