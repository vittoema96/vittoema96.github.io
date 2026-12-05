import { getModifiedItemData } from '@/features/character/calculations/equipment.ts';
import React, { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useOverlay } from '@/app/inventory/useOverlay.ts';
import { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { FitText } from '@/shared/ui/FitText.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { getDisplayName } from '@/features/item/display.ts';
import { isCloseCombat, isType, isUnacquirable } from '@/features/item/utils.ts';
import { allItems } from '@/data';
import { getDamageRatingBonus } from '@/features/character/feats/rules';
import { useItemManagement } from '@/app/inventory/useItemManagement.ts';
import { ITEM_ICON_URLS } from '@/app/inventory/itemIconData.ts';
import type { CSSProperties } from 'react';
import SendItemButton from '@/app/party/SendItemButton.tsx';


interface InventoryRowProps {
    characterItem: CharacterItem | CustomItem
    isSelected: boolean
    onSelect: () => void
    showBadges?: boolean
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
    showBadges = true
}: Readonly<InventoryRowProps>) {
    const { t } = useTranslation()

    const nameInputRef = useRef<HTMLInputElement>(null)
    const [isEditingName, setIsEditingName] = useState(false)
    const [editedName, setEditedName] = useState(characterItem.customName ?? '')
    const { updateItemCustomName } = useItemManagement()
    const { character } = useCharacter()
    let itemData
    if("id" in characterItem){ itemData = getModifiedItemData(characterItem, character.perks) ?? allItems[characterItem.id]! }
    else { itemData = characterItem; }

    // Check if item can be sold/deleted (unacquirable items cannot)
    const canSellDelete = !isUnacquirable(itemData.ID || '')
    const quantity = characterItem.quantity

    // Use overlay hook for sell/delete functionality (only if item can be sold/deleted)
    const {
        showOverlay,
        handleHideOverlay,
        handleSell,
        handleDelete,
        longPressHandlers
    } = useOverlay(characterItem, canSellDelete, canSellDelete)

    // Focus input when editing starts
    useEffect(() => {
        if (isEditingName && nameInputRef.current) {
            nameInputRef.current.focus()
            nameInputRef.current.select()
        }
    }, [isEditingName])

    // TODO could move the renaming logic to useOverlay
    const handleStartRename = () => {
        setEditedName(characterItem.customName || '')
        setIsEditingName(true)
        handleHideOverlay()
    }
    const handleSaveName = () => {
        updateItemCustomName(characterItem, editedName)
        setIsEditingName(false)
    }
    const handleCancelEditing = () => {
        setEditedName(characterItem.customName || '')
        setIsEditingName(false)
    }
    const handleNameKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSaveName()
        } else if (e.key === 'Escape') {
            handleCancelEditing()
        }
    }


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
        if(itemData.ID){
            if (isType(itemData, 'weapon') || isType(itemData, 'aid')) {
                return itemData.CATEGORY;
            }
            // Apparel types FOR NOW use all the same icon TODO
            if (isType(itemData, 'apparel')) {
                return 'armor';
            }
        }
        return 'caps' // Default fallback
    }

    // Get item subinfo (type, damage, DR, etc.)
    const getItemSubInfo = () => {
        // Weapon - show damage and type
        if(itemData.ID){
            if (isType(itemData, 'weapon')) {
                const meleeDamageBonus = isCloseCombat(itemData.CATEGORY) ? character.meleeDamage : 0;
                const damageRatingBonus = "id" in characterItem
                    ? getDamageRatingBonus(character, characterItem, itemData) + meleeDamageBonus
                    : meleeDamageBonus
                const totalDamage = itemData.DAMAGE_RATING + damageRatingBonus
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
                return t(`${itemData.ID}Effect`, {defaultValue: ''}) || t(itemData.CATEGORY);
            }
        }
        return t(itemData.CATEGORY || "ERROR")
    }

    // Check if item has special badges
    const getBadges = () => {
        const badges = []

        // Equipped badge - show icon instead of text
        if ({equipped: false, ...characterItem}.equipped) {
            badges.push({ type: 'equipped', icon: 'armor', color: 'success' })
        }

        return badges
    }

    const handleRowClick = () => {
        onSelect()
    }

    const badges = showBadges ? getBadges() : []

    // Calculate text length for dynamic font sizing
    // Use getDisplayName to show [+N] for modded items (except robot parts)
    const itemName = getDisplayName(characterItem, t)

    return (
        <div
            className={`inventory-row ${isSelected ? 'selected' : ''}`}
            {...longPressHandlers}
            onContextMenu={e => e.preventDefault()}
        >
            {/* Compact Row Header */}
            <div className="inventory-row__header" onClick={handleRowClick}>
                <div
                    className="inventory-row__icon themed-svg"
                    data-icon={getItemIcon()}
                    style={
                        getItemIconUrl()
                            ? ({ '--image-url': getItemIconUrl() } as CSSProperties)
                            : undefined
                    }
                ></div>

                <div className="inventory-row__info">
                    <div className="inventory-row__name">
                        {isEditingName ? (
                            <input
                                ref={nameInputRef}
                                type="text"
                                className="inventory-row__name-input"
                                value={editedName}
                                onChange={e => setEditedName(e.target.value)}
                                onKeyDown={handleNameKeyDown}
                                onBlur={handleSaveName}
                                onClick={e => e.stopPropagation()}
                                placeholder={"..."}
                            />
                        ) : (
                            <>
                                <FitText center={false} wrap={true} maxSize={15}>
                                    {itemName}
                                </FitText>
                                {badges.length > 0 && (
                                    <span className="inventory-row__badges">
                                        {badges.map(badge => (
                                            <span
                                                key={(itemData.ID ?? characterItem.customName) + badge.icon}
                                                className={`inventory-row__badge badge-${badge.color}`}
                                                title={badge.icon ? t('equipped') : ''}
                                            >
                                                <div
                                                    className="themed-svg"
                                                    data-icon={badge.icon}
                                                ></div>
                                            </span>
                                        ))}
                                    </span>
                                )}
                            </>
                        )}
                    </div>
                    <div className="inventory-row__subinfo">
                        <FitText center={false} wrap={true} minSize={8} maxSize={10}>
                            {getItemSubInfo()}
                        </FitText>
                    </div>
                </div>

                {quantity > 0 && (
                    <div className="inventory-row__quantity">
                        <span>{quantity}x</span>
                    </div>
                )}
            </div>

            {/* Sell/Delete/Rename Overlay - shown on long press */}
            {canSellDelete && (
                <div
                    className={`card-overlay ${showOverlay ? '' : 'hidden'}`}
                    onClick={handleHideOverlay}
                >
                    {
                        <button
                            className="rename-button"
                            onClick={e => {
                                e.stopPropagation();
                                handleStartRename();
                            }}
                            title={t('editItemName')}
                        >
                            <i className="fas fa-pen"></i>
                        </button>
                    }
                    {canSellDelete && (
                        <button
                            className="confirmButton"
                            style={{ flex: 0 }}
                            data-icon="caps"
                            onClick={e => {
                                e.stopPropagation();
                                handleSell();
                            }}
                            title={t('sell')}
                        >
                            <img src="img/svg/caps.svg" alt="Sell" />
                        </button>
                    )}
                    <SendItemButton characterItem={characterItem} onOpen={handleHideOverlay} />
                    {canSellDelete && (
                        <button
                            className="delete-button"
                            onClick={e => {
                                e.stopPropagation();
                                handleDelete();
                            }}
                            title={t('delete')}
                        >
                            <i className="fas fa-trash"></i>
                        </button>
                    )}
                </div>
            )}
        </div>);
}

export default InventoryRow
