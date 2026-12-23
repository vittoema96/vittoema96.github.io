/**
 * Inventory changes. Each function takes the latest saved character (the `prev` of an updater)
 * and returns the item fields it changed, ready to spread into an update:
 *
 *     updateCharacter(prev => ({ ...equipItem(prev, item.uid, 'left'), caps: prev.caps - 5 }))
 *
 * Stacks are addressed by `uid`. A uid that no longer exists (or is a virtual attack) changes
 * nothing: there is no fallback to matching by value. Results may leave identical stacks
 * unmerged: normalize() merges them when the update is applied.
 */
import type { CharacterItem, CustomItem, RawCharacter } from '@/features/character/model/types.ts';
import type { ItemDefinition, Side } from '@/features/item/types.ts';
import type { PerkId } from '@/features/character/feats/perks.ts';
import { allItems, mod } from '@/data';
import { isType, isUnacquirable, getItemDefinition } from '@/features/item/utils.ts';
import { hasApparelConflict } from '@/features/item/apparel.ts';
import { getModdedItemData } from '@/features/item/effects.ts';
import { getFeatSelection } from '@/features/character/feats/featSelection.ts';
import { canEquipApparel, getRobotPartIds } from '@/features/character/calculations/equipment.ts';
import {
    canMountPowerArmorPiece,
    isFrameWorn,
    isPowerArmorFrame,
    isPowerArmorPiece,
} from '@/features/item/powerArmor.ts';
import { getEffectiveSpecial } from '@/features/character/implants.ts';
import { newItemUid, withoutUid } from '@/features/character/save/itemUid.ts';
import { getActiveInventory, isWeaponAmmo } from '@/features/character/calculations/inventory.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import { isSameConfiguration } from '@/features/item/utils.ts';

/** Adds a stack (database or custom item), merged into an identical stack when present. */
export function addItem(
    save: RawCharacter,
    item: CharacterItem | CustomItem,
): Partial<Pick<RawCharacter, 'items' | 'customItems'>> {
    if (!('id' in item)) {
        return {
            customItems: applyAddItem(save.customItems, { ...withoutUid(item), uid: newItemUid() }),
        };
    }
    const value = withoutUid(item);
    return {
        items: applyAddItem(save.items, {
            ...value,
            uid: newItemUid(),
            equipped: value.equipped ?? false,
        }),
    };
}

/** Removes up to `quantity` from the stack `uid` (an item or a custom item). */
export function removeItem(
    save: RawCharacter,
    uid: string,
    quantity: number,
): Pick<RawCharacter, 'items' | 'customItems'> {
    return {
        items: removeQuantity(save.items, uid, quantity),
        customItems: removeQuantity(save.customItems, uid, quantity),
    };
}

/** How many received transfer ids a save remembers (the oldest are forgotten first). */
export const MAX_RECEIVED_TRANSFERS = 200;

/** An item as it travels to another character: no uid, unequipped, never a grant. */
export type TransferItem =
    | Omit<CharacterItem, 'uid' | 'equipped' | 'side' | 'grantedBy'>
    | Omit<CustomItem, 'uid'>;

/**
 * True for items the player can sell or delete. Unacquirable items cannot, nor can items a feat
 * grants (robot arms): the grant would add them back.
 */
export function canDiscardItem(item: CharacterItem | CustomItem): boolean {
    return !('id' in item) || (!item.grantedBy && !isUnacquirable(item.id));
}

/** True for items that can move to another character (not granted by a feat, not unacquirable). */
export function canTransferItem(item: CharacterItem | CustomItem): boolean {
    if (!('id' in item)) {
        return true;
    }
    return (
        !item.grantedBy &&
        !item.definition &&
        allItems[item.id] !== undefined &&
        !isUnacquirable(item.id)
    );
}

/**
 * Takes up to `quantity` items of the stack `uid` out of the inventory, to give them to another
 * character. Returns the change and the items taken, or null (changing nothing) when the stack
 * is gone or cannot be transferred.
 */
export function takeItem(
    save: RawCharacter,
    uid: string,
    quantity: number,
): { change: Pick<RawCharacter, 'items' | 'customItems'>; item: TransferItem } | null {
    const stack =
        save.items.find(entry => entry.uid === uid) ??
        save.customItems.find(entry => entry.uid === uid);
    const count = Math.min(Math.floor(quantity), stack?.quantity ?? 0);
    if (!stack || count < 1 || !canTransferItem(stack)) {
        return null;
    }
    let item: TransferItem;
    if ('id' in stack) {
        item = { id: stack.id, quantity: count, mods: [...stack.mods] };
        if (stack.customName) {
            item.customName = stack.customName;
        }
    } else {
        item = { ...withoutUid(stack), quantity: count };
    }
    return { change: removeItem(save, uid, count), item };
}

/**
 * Adds an item received from another character, once per transfer id. Returns null, changing
 * nothing, when the transfer was already received. Items this character cannot hold (unknown or
 * unacquirable ids) are not added, but the transfer is still recorded as received.
 */
export function receiveItem(
    save: RawCharacter,
    transferId: string,
    item: TransferItem,
): Partial<Pick<RawCharacter, 'items' | 'customItems' | 'receivedTransfers'>> | null {
    if (save.receivedTransfers.includes(transferId)) {
        return null;
    }
    const receivedTransfers = [...save.receivedTransfers, transferId].slice(
        -MAX_RECEIVED_TRANSFERS,
    );
    const added = 'id' in item ? { ...item, equipped: false } : item;
    return canTransferItem(added)
        ? { ...addItem(save, added), receivedTransfers }
        : { receivedTransfers };
}

/** The rare perk a rare book unlocks (its `RARE_PERK`), or undefined for any other item. */
export function getRareBookPerk(itemId: string): PerkId | undefined {
    const itemData = allItems[itemId];
    if (itemData?.CATEGORY !== 'rareBook' || !('RARE_PERK' in itemData)) {
        return undefined;
    }
    return itemData.RARE_PERK as PerkId;
}

/**
 * Reads one copy of the rare book `uid`: the copy is used up and its rare perk is unlocked,
 * so it can be taken when levelling up (it is not taken here). Returns null, changing nothing,
 * when the stack is gone or is not a rare book.
 */
export function readRareBook(
    save: RawCharacter,
    uid: string,
): Pick<RawCharacter, 'items' | 'customItems' | 'unlockedRarePerks'> | null {
    const stack = save.items.find(item => item.uid === uid);
    const perk = stack && getRareBookPerk(stack.id);
    if (!perk) {
        return null;
    }
    return {
        ...removeItem(save, uid, 1),
        unlockedRarePerks: save.unlockedRarePerks.includes(perk)
            ? save.unlockedRarePerks
            : [...save.unlockedRarePerks, perk],
    };
}

/**
 * What a custom stack can become: the content of a custom item, or the name, quantity and
 * definition of a custom weapon, apparel or aid (its equip state and side are kept).
 */
export type CustomStackEdit =
    | Omit<CustomItem, 'uid'>
    | { customName: string; quantity: number; definition: ItemDefinition };

/**
 * Replaces the content of the custom stack `uid`. The edited stack takes a new uid and merges
 * into an identical stack when there is one. Returns null, changing nothing, when `uid` is not a
 * custom stack (a database item, or a stack that no longer exists).
 */
export function editCustomStack(
    save: RawCharacter,
    uid: string,
    edit: CustomStackEdit,
): Pick<RawCharacter, 'items' | 'customItems'> | null {
    const stack = save.items.find(item => item.uid === uid && item.definition);
    if (stack && 'definition' in edit) {
        const { customName, quantity, definition } = edit;
        return {
            items: applyAddItem(
                save.items.filter(item => item.uid !== uid),
                { ...withoutUid(stack), customName, quantity, definition, uid: newItemUid() },
            ),
            customItems: save.customItems,
        };
    }
    const custom = save.customItems.find(item => item.uid === uid);
    if (custom && !('definition' in edit)) {
        return {
            items: save.items,
            customItems: applyAddItem(
                save.customItems.filter(item => item.uid !== uid),
                { ...edit, uid: newItemUid() },
            ),
        };
    }
    return null;
}

/** Sets the custom name of the whole stack; an empty name clears it (custom items keep theirs). */
export function renameItem(
    save: RawCharacter,
    uid: string,
    customName: string | undefined,
): Pick<RawCharacter, 'items' | 'customItems'> {
    const name = customName?.trim();
    return {
        items: save.items.map(item => (item.uid === uid ? withName(item, name) : item)),
        customItems: save.customItems.map(item =>
            item.uid === uid && name ? { ...item, customName: name } : item,
        ),
    };
}

/** Installs `mods` on `quantity` items of the stack (default: all); fewer are split off. */
export function setItemMods(
    save: RawCharacter,
    uid: string,
    mods: string[],
    quantity?: number,
): Pick<RawCharacter, 'items'> {
    return { items: splitOff(save.items, uid, quantity, item => ({ ...item, mods })) };
}

/**
 * Equips one item of the stack, unequipping apparel that covers the same locations. Does nothing
 * for apparel the character cannot wear and for intrinsic robot parts.
 *
 * Power Armor: a piece goes on the worn frame, or on a carried one put on with it. `asArmor`
 * wears a frameless piece (NCR Salvaged) as plain armor instead. Armor that takes the frame off
 * takes the pieces mounted on it off too.
 */
export function equipItem(
    save: RawCharacter,
    uid: string,
    side?: Side,
    { asArmor = false }: { asArmor?: boolean } = {},
): Pick<RawCharacter, 'items'> {
    const selection = getFeatSelection(save);
    const target = save.items.find(item => item.uid === uid);
    if (
        !target ||
        target.equipped ||
        isIntrinsicRobotPart(target, save) ||
        !canEquipApparel(getItemDefinition(target), selection)
    ) {
        return { items: save.items };
    }
    // A Power Armor piece goes on a frame: one the character carries is put on with it
    const frameUid = asArmor ? undefined : findFrameToWear(save, target);
    if (frameUid) {
        const withFrame = { ...save, ...equipItem(save, frameUid) };
        if (isFrameWorn(withFrame.items)) {
            return equipItem(withFrame, uid, side);
        }
    }
    if (
        !canMountPowerArmorPiece(
            getItemDefinition(target),
            isFrameWorn(save.items),
            getEffectiveSpecial(save.special, save.implants).strength,
        )
    ) {
        return { items: save.items };
    }
    const equipped = { ...target, side };
    // Armor in the frame's way takes the whole Power Armor off; another frame only replaces it
    const removesFrame =
        !isPowerArmorFrame(getItemDefinition(target)) &&
        save.items.some(
            item =>
                item.equipped &&
                isPowerArmorFrame(getItemDefinition(item)) &&
                hasApparelConflict(equipped, item),
        );
    return {
        items: save.items.flatMap(item => {
            if (item.uid === uid) {
                // One item is equipped; the rest of the stack keeps the uid. The rest comes first,
                // so when the copy is unequipped and merges back, the merged stack keeps that uid.
                return item.quantity > 1
                    ? [
                          { ...item, quantity: item.quantity - 1 },
                          { ...item, uid: newItemUid(), quantity: 1, equipped: true, side },
                      ]
                    : [{ ...item, equipped: true, side }];
            }
            if (
                item.equipped &&
                (hasApparelConflict(equipped, item) ||
                    (removesFrame && isPowerArmorPiece(getItemDefinition(item))))
            ) {
                return [{ ...item, equipped: false, side: undefined }];
            }
            return [item];
        }),
    };
}

/**
 * The uid of a carried frame to put on before mounting `target`, when it is a Power Armor piece
 * and no frame is worn. Undefined otherwise (or when the character has no frame).
 */
function findFrameToWear(save: RawCharacter, target: CharacterItem): string | undefined {
    if (!isPowerArmorPiece(getItemDefinition(target)) || isFrameWorn(save.items)) {
        return undefined;
    }
    return save.items.find(item => isPowerArmorFrame(getItemDefinition(item)))?.uid;
}

/**
 * Unequips the stack. Intrinsic robot parts cannot be unequipped. Taking a Power Armor frame off
 * takes the pieces mounted on it off too.
 */
export function unequipItem(save: RawCharacter, uid: string): Pick<RawCharacter, 'items'> {
    const target = save.items.find(item => item.uid === uid);
    const removesFrame = target?.equipped === true && isPowerArmorFrame(getItemDefinition(target));
    return {
        items: save.items.map(item =>
            (item.uid === uid && !isIntrinsicRobotPart(item, save)) ||
            (removesFrame && item.equipped && isPowerArmorPiece(getItemDefinition(item)))
                ? { ...item, equipped: false, side: undefined }
                : item,
        ),
    };
}

/**
 * Changes the health points of the Power Armor piece `uid` by `delta` (negative: damage taken,
 * positive: repairs), between 0 and its max HP. Damage is saved as HP lost, so a piece back to
 * full HP has none. The damaged state is set apart (setArmorPieceBroken).
 */
export function changeArmorPieceHp(
    save: RawCharacter,
    uid: string,
    delta: number,
): Pick<RawCharacter, 'items'> {
    return changeOneArmorPiece(save, uid, item => {
        const data = getModdedItemData(item);
        const maxHp = isPowerArmorPiece(data) ? (data.HP ?? 0) : 0;
        const damage = Math.min(maxHp, Math.max(0, (item.armorDamage ?? 0) - delta));
        return { ...item, armorDamage: damage > 0 ? damage : undefined };
    });
}

/** Marks the Power Armor piece `uid` damaged (it no longer protects its location) or repaired. */
export function setArmorPieceBroken(
    save: RawCharacter,
    uid: string,
    broken: boolean,
): Pick<RawCharacter, 'items'> {
    return changeOneArmorPiece(save, uid, item => ({ ...item, armorBroken: broken || undefined }));
}

/**
 * Applies `change` to one piece of the Power Armor stack `uid`: a stack of several identical
 * pieces gives up one, which becomes its own stack (it merges back once identical again).
 */
function changeOneArmorPiece(
    save: RawCharacter,
    uid: string,
    change: (item: CharacterItem) => CharacterItem,
): Pick<RawCharacter, 'items'> {
    return {
        items: save.items.flatMap(item => {
            if (item.uid !== uid || !isPowerArmorPiece(getItemDefinition(item))) {
                return [item];
            }
            if (item.quantity <= 1) {
                return [change(item)];
            }
            return [
                { ...item, quantity: item.quantity - 1 },
                change({ ...item, uid: newItemUid(), quantity: 1 }),
            ];
        }),
    };
}

/**
 * Robot body parts share one plating: installs `mods` on the part `partUid` and moves every other
 * body part of the origin to `plating` (or to no plating).
 */
export function setRobotPlating(
    save: RawCharacter,
    partUid: string,
    mods: string[],
    plating: string | undefined,
): Pick<RawCharacter, 'items'> {
    const robotPartIds = getRobotPartIds(getFeatSelection(save).origin);
    const isPlating = (modId: string) => {
        const modData = mod[modId];
        return isType(modData, 'mod') && modData.CATEGORY === 'modSlotRobotPlating';
    };
    return {
        items: save.items.map(item => {
            if (item.uid === partUid) {
                return { ...item, mods };
            }
            if (!robotPartIds.has(item.id)) {
                return item;
            }
            const preserved = item.mods.filter(modId => !isPlating(modId));
            return { ...item, mods: plating ? [...preserved, plating] : preserved };
        }),
    };
}

function removeQuantity<T extends { uid?: string | undefined; quantity: number }>(
    entries: T[],
    uid: string,
    quantity: number,
): T[] {
    return entries.flatMap(entry => {
        if (entry.uid !== uid || quantity <= 0) {
            return [entry];
        }
        const left = entry.quantity - quantity;
        return left > 0 ? [{ ...entry, quantity: left }] : [];
    });
}

function withName(item: CharacterItem, name: string | undefined): CharacterItem {
    if (name) {
        return { ...item, customName: name };
    }
    const rest: CharacterItem = { ...item };
    delete rest.customName;
    return rest;
}

/**
 * Applies `change` to `quantity` items of the stack `uid` (default: all of it). When that is less
 * than the stack, the changed items become a new stack and the rest keeps the uid.
 */
function splitOff(
    items: CharacterItem[],
    uid: string,
    quantity: number | undefined,
    change: (item: CharacterItem) => CharacterItem,
): CharacterItem[] {
    return items.flatMap(item => {
        if (item.uid !== uid) {
            return [item];
        }
        const count = Math.min(quantity ?? item.quantity, item.quantity);
        if (count <= 0) {
            return [item];
        }
        if (count === item.quantity) {
            return [change(item)];
        }
        return [
            { ...item, quantity: item.quantity - count },
            change({ ...item, uid: newItemUid(), quantity: count }),
        ];
    });
}

function isIntrinsicRobotPart(item: CharacterItem, save: RawCharacter) {
    const data = getItemDefinition(item);
    return (
        isType(data, 'apparel') &&
        data.CATEGORY === 'robotPart' &&
        getFeatSelection(save).origin.isRobot
    );
}

/**
 * Adds a stack, merging it into an identical stack when there is one (same configuration,
 * including equipped state and provenance). Never mutates its input.
 */
export function applyAddItem<T extends CharacterItem | CustomItem>(items: T[], itemToAdd: T): T[] {
    let found = false;
    const result = items.map(item => {
        if (!found && isSameConfiguration(item, itemToAdd)) {
            found = true;
            return { ...item, quantity: item.quantity + itemToAdd.quantity };
        }
        return item;
    });
    if (!found) {
        result.push({ ...itemToAdd });
    }
    return result;
}

/**
 * Spends `quantity` ammunition for `weapon` across the active stacks, in saved order.
 * Self-ammo weapons (thrown) spend copies of the same configuration as `usingItem`.
 * Throws when there is not enough: callers check first.
 */
export function consumeAmmo(
    save: RawCharacter,
    weapon: WeaponItem,
    quantity: number,
    usingItem: CharacterItem,
): CharacterItem[] {
    if (!Number.isSafeInteger(quantity) || quantity < 0) {
        throw new RangeError('Ammo cost must be a nonnegative integer');
    }
    if (quantity === 0 || !weapon.AMMO_TYPE || weapon.AMMO_TYPE === 'na') {
        return save.items;
    }
    // Active items keep the saved object references (only robot parts are copied, and they are
    // never ammunition), so identity tells which saved stacks may be spent.
    const items = getActiveInventory(save.items, getFeatSelection(save));
    const available = new Set(items.filter(item => isWeaponAmmo(item, weapon, usingItem)));
    if ([...available].reduce((sum, item) => sum + item.quantity, 0) < quantity) {
        throw new RangeError('Not enough ammunition');
    }
    let remaining = quantity;
    return save.items.flatMap(item => {
        if (!available.has(item) || remaining === 0) {
            return item;
        }
        const spent = Math.min(item.quantity, remaining);
        remaining -= spent;
        return item.quantity === spent ? [] : { ...item, quantity: item.quantity - spent };
    });
}
