import type { Character, CharacterItem } from '@/features/character/model/types.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import { apparel } from '@/data/index.ts';
import { isSameConfiguration, isType } from '@/features/item/utils.ts';
import { getGrantedItems } from '@/features/character/feats/rules.ts';
import type { PerkId } from '@/features/character/feats/perks.ts';
import type { FeatSelection } from '@/features/character/feats/types.ts';
import {
    getModifiedItemData,
    getRobotPartIds,
} from '@/features/character/calculations/equipment.ts';
import { VIRTUAL_UID_PREFIX } from '@/features/character/save/itemUid.ts';

/** A virtual attack of the derived inventory: its uid matches no saved stack. */
const virtualItem = (id: string, quantity: number): CharacterItem => ({
    uid: `${VIRTUAL_UID_PREFIX}${id}`,
    id,
    quantity,
    mods: [],
    equipped: false,
});

function getUnarmedStrike(selection: FeatSelection): CharacterItem | undefined {
    return selection.origin?.isRobot ? undefined : virtualItem('weaponUnarmedStrike', 1);
}

/** Saved items that are active for the selection: hidden grants and foreign robot parts left out. */
export function getActiveInventory(items: CharacterItem[], selection: FeatSelection) {
    const grants = getGrantedItems(selection);
    const robotPartIds = getRobotPartIds(selection.origin);
    return items
        .filter(
            item =>
                !item.grantedBy ||
                grants.some(grant => grant.id === item.id && grant.grantedBy === item.grantedBy),
        )
        .flatMap(item => {
            if (apparel[item.id]?.CATEGORY === 'robotPart') {
                return robotPartIds.has(item.id) ? { ...item, equipped: true } : [];
            }
            return item;
        });
}

/**
 * Derived inventory. `items` are the physical active items (they drive weight, DR and equipment
 * bonuses); `displayItems` add the virtual attacks. Both keep the saved uids.
 */
export function getInventory(items: CharacterItem[], selection: FeatSelection) {
    const activeItems = getActiveInventory(items, selection);
    return {
        items: activeItems,
        displayItems: addSpecialWeaponItems(
            activeItems,
            selection.perks,
            getUnarmedStrike(selection),
        ),
    };
}

function addSpecialWeaponItems(
    items: CharacterItem[],
    perks: PerkId[],
    unarmed: CharacterItem | undefined,
) {
    const resultItems = items.map(item => ({ ...item }));

    const addSpecialItem = (
        itemToCheck: CharacterItem,
        specialItemId: string,
        condition: boolean,
    ) => {
        if (condition) {
            const existingItem = resultItems.find(i => i.id === specialItemId);
            if (existingItem) {
                existingItem.quantity += itemToCheck.quantity;
            } else {
                resultItems.push(virtualItem(specialItemId, itemToCheck.quantity));
            }
        }
    };

    const gunBashCondition = (twoHandedCondition: boolean, itemData: WeaponItem) => {
        // A weapon built into a robot has no stock to strike with
        const hasGunBash =
            ['bigGuns', 'smallGuns', 'energyWeapons'].includes(itemData.CATEGORY) &&
            !itemData.QUALITIES.includes('qualityRobotOnly');
        const isTwoHanded = itemData.QUALITIES.includes('qualityTwoHanded');
        return hasGunBash && twoHandedCondition === isTwoHanded;
    };
    if (unarmed && !items.some(item => item.id === unarmed.id)) {
        resultItems.push(unarmed);
    }

    for (const item of items) {
        const data = getModifiedItemData(item, perks);
        if (!isType(data, 'weapon')) {
            continue;
        }
        addSpecialItem(item, 'weaponGunBashOneHanded', gunBashCondition(false, data));
        addSpecialItem(item, 'weaponGunBash', gunBashCondition(true, data));
        addSpecialItem(item, 'weaponBayonet', item.mods.includes('modBayonet'));
        addSpecialItem(item, 'weaponLargeBayonet', item.mods.includes('modLargeBayonet'));
        addSpecialItem(
            item,
            'weaponMissileLauncherBayonet',
            item.mods.includes('modBayonetMissileLauncher'),
        );
        addSpecialItem(item, 'weaponShredder', item.mods.includes('modShredder'));
    }
    return resultItems;
}

export const getWeaponAmmoCount = (
    weapon: WeaponItem,
    character: Character,
    usingItem: CharacterItem,
) => {
    if (weapon.AMMO_TYPE === 'na') {
        return Infinity;
    }
    return character.items.reduce(
        (total, item) => total + (isWeaponAmmo(item, weapon, usingItem) ? item.quantity : 0),
        0,
    );
};

export function isWeaponAmmo(item: CharacterItem, weapon: WeaponItem, usingItem: CharacterItem) {
    return weapon.AMMO_TYPE === 'self'
        ? isSameConfiguration(item, usingItem)
        : item.id === weapon.AMMO_TYPE;
}

export const getWeaponAmmoPerShot = (weapon: WeaponItem) => {
    if (['na', undefined, '-'].includes(weapon.AMMO_TYPE)) {
        return 0;
    }

    // Each quality multiplies what a shot costs: a Two-Shot (Ammo-Hungry 2) Gatling spends 20
    return weapon.QUALITIES.reduce((ammo, quality) => {
        const [id, rating] = quality.split(':');
        if (id === 'qualityGatling') {
            return ammo * 10;
        }
        return id === 'qualityAmmoHungry' ? ammo * (Number(rating) || 1) : ammo;
    }, 1);
};

export const hasEnoughAmmo = (weapon: WeaponItem, character: Character, usingItem: CharacterItem) =>
    getWeaponAmmoCount(weapon, character, usingItem) >= getWeaponAmmoPerShot(weapon);
