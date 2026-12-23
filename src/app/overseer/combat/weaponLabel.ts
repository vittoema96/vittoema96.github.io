import type { TFunction } from 'i18next';
import { weapon as weaponData } from '@/data/index.ts';
import { getDisplayName } from '@/features/item/display.ts';
import { getModdedItemData } from '@/features/item/effects.ts';
import { isType } from '@/features/item/utils.ts';
import type { ArsenalEntry, NpcWeapon } from '@/features/overseer/npc.ts';

/** The weapon of an arsenal row with its mods, or null when its database ID no longer exists. */
export function resolveArsenalEntry(entry: ArsenalEntry): NpcWeapon | null {
    if ('custom' in entry) {
        const { custom } = entry;
        return {
            name: custom.name,
            isCustom: true,
            mods: [],
            category: custom.category,
            damage: custom.damage,
            damageTypes: [custom.damageType],
            fireRate: custom.fireRate,
            effects: custom.effects,
            qualities: [],
        };
    }
    if (!weaponData[entry.weaponId]) {
        return null;
    }
    const data = getModdedItemData({
        id: entry.weaponId,
        quantity: 1,
        equipped: false,
        mods: entry.mods,
    });
    if (!isType(data, 'weapon')) {
        return null;
    }
    return {
        name: data.ID,
        isCustom: false,
        mods: entry.mods,
        category: data.CATEGORY,
        damage: data.DAMAGE_RATING,
        damageTypes: data.DAMAGE_TYPES,
        fireRate: Number(data.FIRE_RATE) || 0,
        effects: data.EFFECTS,
        qualities: data.QUALITIES,
    };
}

/** The weapon's name: the custom one, or the database name with its mod descriptors. */
export function getWeaponLabel(weapon: NpcWeapon, t: TFunction): string {
    if (weapon.isCustom) {
        return weapon.name || t('combatCustomWeapon');
    }
    return getDisplayName({ id: weapon.name, quantity: 1, equipped: false, mods: weapon.mods }, t);
}
