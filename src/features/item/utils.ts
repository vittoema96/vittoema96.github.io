import type {
    AidItem,
    AmmoItem,
    BaseItem,
    Item,
    ItemCategory,
    ItemType,
    ModItem,
} from '@/features/item/types.ts';
import type { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import type { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import { allItems } from '@/data/index.ts';

/**
 * Check if two items have the same configuration (id + mods)
 */
export function isSameConfiguration<T extends CharacterItem | CustomItem>(item1: T, item2: T) {
    return getUniqueKey(item1) === getUniqueKey(item2);
}

type ItemMap = {
    [K in ItemType]: K extends 'weapon'
        ? WeaponItem
        : K extends 'apparel'
          ? ApparelItem
          : K extends 'aid'
            ? AidItem
            : K extends 'ammo'
              ? AmmoItem
              : K extends 'mod'
                ? ModItem
                : BaseItem;
};

export function isType<T extends ItemType>(
    item: Item | null | undefined,
    type: T,
): item is ItemMap[T] {
    return item?.TYPE === type;
}

export function isCloseCombat(category: ItemCategory | undefined) {
    if (!category) {
        return false;
    }
    return ['meleeWeapons', 'unarmed'].includes(category);
}

/**
 * Whether an attack with this weapon may add damage dice with AP: melee, unarmed and thrown
 * attacks (Corebook, Add Extra Damage). Mines and placed charges are not thrown.
 */
export function canBuyDamageWithAp(category: ItemCategory, qualities: readonly string[]): boolean {
    return (
        isCloseCombat(category) ||
        category === 'throwing' ||
        (category === 'explosives' && qualities.includes('qualityThrown'))
    );
}

/**
 * The data of a stack: its own definition for a custom weapon, apparel or aid, otherwise the
 * database entry of its ID. Use this instead of reading allItems by ID, so custom items work.
 */
export function getItemDefinition(
    item: Pick<CharacterItem, 'id' | 'definition'>,
): Item | undefined {
    return item.definition ?? allItems[item.id];
}

export function isUnacquirable(target: string | Pick<BaseItem, 'ID' | 'TAGS'>): boolean {
    const item = typeof target === 'string' ? allItems[target] : target;
    return item?.TAGS?.includes('unacquirable') ?? false;
}

/**
 * Whether a player can get this item normally: not unacquirable, not a Mr Handy arm or another
 * weapon built into a robot, not a companion weapon.
 */
export function isPlayerAcquirable(item: Item): boolean {
    if (isUnacquirable(item)) {
        return false;
    }
    return !(
        isType(item, 'weapon') &&
        (item.QUALITIES.includes('qualityMrHandyOnly') ||
            item.QUALITIES.includes('qualityRobotOnly') ||
            item.TAGS.includes('companion'))
    );
}

export function getUniqueKey(item: CharacterItem | CustomItem) {
    const itemData = {
        grantedBy: undefined,
        id: 'customItem',
        side: undefined,
        equipped: undefined,
        mods: [],
        COST: undefined,
        WEIGHT: undefined,
        RARITY: undefined,
        CATEGORY: undefined,
        TYPE: undefined,
        description: undefined,
        definition: undefined,
        ...item,
    };
    return [
        itemData.id,
        itemData.side,
        itemData.equipped,
        itemData.customName,
        itemData.mods.toSorted(),
        itemData.COST,
        itemData.WEIGHT,
        itemData.RARITY,
        itemData.CATEGORY,
        itemData.TYPE,
        itemData.description,
        itemData.definition ? JSON.stringify(itemData.definition) : undefined,
        itemData.grantedBy,
    ]
        .filter(v => v !== undefined)
        .join('|');
}
