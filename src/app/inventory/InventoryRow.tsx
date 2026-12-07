import { getModifiedItemData } from '@/features/character/calculations/equipment.ts';
import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useOverlay } from '@/app/inventory/useOverlay.ts';
import { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import ListRow from '@/shared/ui/ListRow.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { getDisplayName } from '@/features/item/display.ts';
import { isCloseCombat, isType, isUnacquirable, getItemDefinition } from '@/features/item/utils.ts';
import { getDamageRatingBonus } from '@/features/character/feats/rules';
import { useItemManagement } from '@/app/inventory/useItemManagement.ts';
import { ITEM_ICON_URLS } from '@/app/inventory/itemIconData.ts';
import type { CSSProperties } from 'react';
import SendItemButton from '@/app/party/SendItemButton.tsx';

interface InventoryRowProps {
    characterItem: CharacterItem | CustomItem;
    isSelected: boolean;
    onSelect: () => void;
    showBadges?: boolean;
}
/**
 * Compact inventory row that can be selected to display details in a dedicated area
 * Click to select/deselect, long press for sell/delete/rename options
 * Supports both database items (CharacterItem) and custom items (CustomItem)
 */
function InventoryRow({
    characterItem,
    isSelected,
    onSelect,
    showBadges = true,
}: Readonly<InventoryRowProps>) {
    const { t } = useTranslation();

    const nameInputRef = useRef<HTMLInputElement>(null);
    const [isEditingName, setIsEditingName] = useState(false);
    const [editedName, setEditedName] = useState(characterItem.customName ?? '');
    const { updateItemCustomName } = useItemManagement();
    const { character, readOnly } = useCharacter();
    let itemData;
    if ('id' in characterItem) {
        itemData =
            getModifiedItemData(
                characterItem,
                character.perks,
                character.items,
                character.activeEffects,
            ) ?? getItemDefinition(characterItem)!;
    } else {
        itemData = characterItem;
    }

    // Check if item can be sold/deleted (unacquirable items cannot)
    const canSellDelete = !isUnacquirable(itemData.ID || '');
    const quantity = characterItem.quantity;

    // Use overlay hook for sell/delete functionality (only if item can be sold/deleted)
    const { showOverlay, handleHideOverlay, handleSell, handleDelete, longPressHandlers } =
        useOverlay(characterItem, canSellDelete, canSellDelete);

    // Focus input when editing starts
    useEffect(() => {
        if (isEditingName && nameInputRef.current) {
            nameInputRef.current.focus();
            nameInputRef.current.select();
        }
    }, [isEditingName]);

    // TODO could move the renaming logic to useOverlay
    const handleStartRename = () => {
        setEditedName(characterItem.customName || '');
        setIsEditingName(true);
        handleHideOverlay();
    };
    const handleSaveName = () => {
        updateItemCustomName(characterItem, editedName);
        setIsEditingName(false);
    };
    const handleCancelEditing = () => {
        setEditedName(characterItem.customName || '');
        setIsEditingName(false);
    };
    const handleNameKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSaveName();
        } else if (e.key === 'Escape') {
            handleCancelEditing();
        }
    };

    // Artwork for items without a dedicated icon (see scripts/build_item_icons.mjs)
    const getItemIconUrl = (): string | undefined => {
        if (!itemData.ID) {
            return undefined;
        }
        const category = 'CATEGORY' in itemData ? String(itemData.CATEGORY) : undefined;
        if (isType(itemData, 'apparel')) {
            return ITEM_ICON_URLS[`apparel:${category}`];
        }
        if (isType(itemData, 'aid') && category === 'misc') {
            return ITEM_ICON_URLS['aid:misc'];
        }
        if (isType(itemData, 'ammo') || isType(itemData, 'other')) {
            return ITEM_ICON_URLS[`other:${category}`];
        }
        return undefined;
    };

    // Determine item type for icon
    const getItemIcon = () => {
        // Weapon and Aid use their category
        if (itemData.ID) {
            if (isType(itemData, 'weapon') || isType(itemData, 'aid')) {
                return itemData.CATEGORY;
            }
            // Apparel types FOR NOW use all the same icon TODO
            if (isType(itemData, 'apparel')) {
                return 'armor';
            }
        }
        return 'caps'; // Default fallback
    };

    // Get item subinfo (type, damage, DR, etc.)
    const getItemSubInfo = () => {
        // Weapon - show damage and type
        if (itemData.ID) {
            if (isType(itemData, 'weapon')) {
                const meleeDamageBonus = isCloseCombat(itemData.CATEGORY)
                    ? character.meleeDamage
                    : 0;
                const damageRatingBonus =
                    'id' in characterItem
                        ? getDamageRatingBonus(character, characterItem, itemData) +
                          meleeDamageBonus
                        : meleeDamageBonus;
                const totalDamage = itemData.DAMAGE_RATING + damageRatingBonus;
                return `${t(itemData.CATEGORY)} • ${totalDamage} ${itemData.DAMAGE_TYPES.map(dt => t(dt)).join(', ')}`;
            }

            if (isType(itemData, 'apparel')) {
                const physical = itemData.PHYSICAL_RES;
                const energy = itemData.ENERGY_RES;
                const radiation =
                    itemData.RADIATION_RES === Infinity ? t('immune') : itemData.RADIATION_RES;
                return `${t('damageReduction')}: ${physical} - ${energy} - ${radiation}`;
            }

            // TODO improve subinfo
            if (isType(itemData, 'aid')) {
                return t(`${itemData.ID}Effect`, { defaultValue: '' }) || t(itemData.CATEGORY);
            }
        }
        return t(itemData.CATEGORY || 'ERROR');
    };

    const isEquipped = 'equipped' in characterItem && characterItem.equipped;
    const iconUrl = getItemIconUrl();

    // getDisplayName shows [+N] for modded items (except robot parts)
    const itemName = getDisplayName(characterItem, t);

    return (
        <ListRow
            className="inventory-row"
            selected={isSelected}
            onSelect={isEditingName ? undefined : onSelect}
            {...longPressHandlers}
            onContextMenu={e => e.preventDefault()}
            lead={
                <div
                    className="inventory-row__icon themed-svg"
                    data-icon={getItemIcon()}
                    style={iconUrl ? ({ '--image-url': iconUrl } as CSSProperties) : undefined}
                ></div>
            }
            title={
                isEditingName ? (
                    <input
                        ref={nameInputRef}
                        type="text"
                        className="inventory-row__name-input"
                        value={editedName}
                        onChange={e => setEditedName(e.target.value)}
                        onKeyDown={handleNameKeyDown}
                        onBlur={handleSaveName}
                        onClick={e => e.stopPropagation()}
                        placeholder={'...'}
                    />
                ) : (
                    itemName
                )
            }
            subtitle={getItemSubInfo()}
            badges={
                <>
                    {showBadges && isEquipped && (
                        <span className="badge inventory-row__equipped" title={t('equipped')}>
                            <span className="themed-svg" data-icon="armor"></span>
                        </span>
                    )}
                    {quantity > 0 && <span className="badge">{quantity}x</span>}
                </>
            }
            overlay={
                canSellDelete &&
                !readOnly && (
                    <div
                        className={`card-overlay ${showOverlay ? '' : 'hidden'}`}
                        onClick={handleHideOverlay}
                    >
                        <IconButton
                            variant="primary"
                            icon="fas fa-pen"
                            label={t('editItemName')}
                            onClick={e => {
                                e.stopPropagation();
                                handleStartRename();
                            }}
                        />
                        <IconButton
                            variant="primary"
                            label={t('sell')}
                            onClick={e => {
                                e.stopPropagation();
                                handleSell();
                            }}
                        >
                            <img src="img/svg/caps.svg" alt="" />
                        </IconButton>
                        <SendItemButton characterItem={characterItem} onOpen={handleHideOverlay} />
                        <IconButton
                            variant="danger"
                            icon="fas fa-trash"
                            label={t('delete')}
                            onClick={e => {
                                e.stopPropagation();
                                handleDelete();
                            }}
                        />
                    </div>
                )
            }
        />
    );
}

export default InventoryRow;
