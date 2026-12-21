import type { TFunction } from 'i18next';
import { weapon as weaponData } from '@/data';
import type { ArsenalEntry, NpcWeapon } from '@/features/overseer/npc.ts';

/** The weapon of an arsenal row, or null when its database ID no longer exists. */
export function resolveArsenalEntry(entry: ArsenalEntry): NpcWeapon | null {
    if ('custom' in entry) {
        const { custom } = entry;
        return {
            name: custom.name,
            isCustom: true,
            category: custom.category,
            damage: custom.damage,
            damageTypes: [custom.damageType],
            fireRate: custom.fireRate,
            effects: custom.effects,
            qualities: [],
        };
    }
    const data = weaponData[entry.weaponId];
    if (!data) {
        return null;
    }
    return {
        name: data.ID,
        isCustom: false,
        category: data.CATEGORY,
        damage: data.DAMAGE_RATING,
        damageTypes: data.DAMAGE_TYPES,
        fireRate: Number(data.FIRE_RATE) || 0,
        effects: data.EFFECTS,
        qualities: data.QUALITIES,
    };
}

export function getWeaponLabel(weapon: NpcWeapon, t: TFunction): string {
    return weapon.isCustom ? weapon.name || t('combatCustomWeapon') : t(weapon.name);
}
