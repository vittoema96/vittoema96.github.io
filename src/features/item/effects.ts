import type { DamageType, LegendaryEffect, ModItem } from '@/features/item/types.ts';
import { WEAPON_CATEGORIES } from '@/features/item/types.ts';
import type { CharacterItem } from '@/features/character/model/types.ts';
import type { Range, WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import type { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import { allItems, legendaryEffects } from '@/data';
import { isType, getItemDefinition } from '@/features/item/utils.ts';

/** Item effects: how mods, legendary effects and feats change an item's stats. */

const addValues: {
    (base: number, addition: string): number;
    (base: '-', addition: string): '-';
    (base: number | '-', addition: string): number | '-';
} = (base: number | '-', addition: string): any => {
    const baseValue = Number(base);
    if (Number.isNaN(baseValue)) {
        return '-';
    }
    return baseValue + (Number(addition) || 0);
};

const mutuallyExclusiveQualities: Record<string, string> = {
    qualityAccurate: 'qualityInaccurate',
    qualityInaccurate: 'qualityAccurate',
    qualityReliable: 'qualityUnreliable',
    qualityUnreliable: 'qualityReliable',
};

const rangeOrder: readonly Range[] = ['rangeR', 'rangeC', 'rangeM', 'rangeL', 'rangeE'];

function getEffectPhase(effect: string): number {
    const effectType = effect.split(':')[0] ?? '';
    if (effectType.endsWith('Set')) {
        return 0;
    }
    if (effectType.endsWith('Remove')) {
        return 2;
    }
    return 1;
}

// TODO should not be string, string, but defined fields
function applyWeaponEffect(modifiedData: WeaponItem, effectType: string, value: string) {
    switch (effectType) {
        case 'damageAdd':
            modifiedData.DAMAGE_RATING = addValues(modifiedData.DAMAGE_RATING, value);
            break;
        case 'damageSet':
            modifiedData.DAMAGE_RATING = Number(value);
            break;
        case 'fireRateAdd':
            modifiedData.FIRE_RATE = addValues(modifiedData.FIRE_RATE, value);
            break;
        case 'weightSet':
            // Mod weights are summed before effects run, so this overrides them too.
            modifiedData.WEIGHT = Number(value);
            break;
        case 'damageTypeSet':
            // Comma-separated for weapons that deal several types, e.g. "physical,energy".
            modifiedData.DAMAGE_TYPES = value.split(',') as DamageType[];
            break;
        case 'ammoSet':
            modifiedData.AMMO_TYPE = value;
            break;
        case 'categorySet': {
            const category = WEAPON_CATEGORIES.find(candidate => candidate === value);
            if (category) {
                modifiedData.CATEGORY = category;
            }
            break;
        }
        case 'rangeAdd': {
            const currentIndex = rangeOrder.indexOf(modifiedData.RANGE);
            const newIndex = Math.max(
                0,
                Math.min(currentIndex + Number(value), rangeOrder.length - 1),
            );
            if (rangeOrder[newIndex]) {
                modifiedData.RANGE = rangeOrder[newIndex];
            }
            break;
        }

        case 'qualityAdd': {
            // Adding Recoil to a weapon that already has it raises the rating by 1 instead
            // (Violent legendary, the only manual source that adds Recoil).
            const existingRecoil = value.startsWith('qualityRecoil:')
                ? modifiedData.QUALITIES.findIndex(q => q.startsWith('qualityRecoil:'))
                : -1;
            if (existingRecoil !== -1) {
                const rating = Number(modifiedData.QUALITIES[existingRecoil]!.split(':')[1]) || 0;
                const qualities = [...modifiedData.QUALITIES];
                qualities[existingRecoil] = `qualityRecoil:${rating + 1}`;
                modifiedData.QUALITIES = qualities;
            } else if (
                mutuallyExclusiveQualities[value] ||
                !modifiedData.QUALITIES.includes(value)
            ) {
                modifiedData.QUALITIES = [...modifiedData.QUALITIES, value];
            }
            break;
        }
        case 'qualityRemove':
            if (modifiedData.QUALITIES) {
                modifiedData.QUALITIES = modifiedData.QUALITIES.filter(
                    q => q !== value && !q.startsWith(value + ':'),
                );
            }
            break;
        case 'tagAdd':
            if (!modifiedData.TAGS.includes(value)) {
                modifiedData.TAGS = [...modifiedData.TAGS, value];
            }
            break;
        case 'tagRemove':
            modifiedData.TAGS = modifiedData.TAGS.filter(tag => tag !== value);
            break;
        case 'allowMuzzleMod': // TODO This column doesn't exist
            modifiedData.ALLOW_MUZZLE_MOD = value === 'true';
            break;
        case 'rerollHitLocation':
            modifiedData.REROLL_HIT_LOCATION = value === 'true';
            if (
                modifiedData.REROLL_HIT_LOCATION &&
                !modifiedData.QUALITIES.includes('qualitySpecialRerollHitLocation')
            ) {
                modifiedData.QUALITIES = [
                    ...modifiedData.QUALITIES,
                    'qualitySpecialRerollHitLocation',
                ];
            }
            break;
    }
    return modifiedData;
}

const APPAREL_STAT_OPERATIONS = new Set([
    'physicalResAdd',
    'energyResAdd',
    'radiationResAdd',
    'meleeResAdd',
    'explosiveResAdd',
    'fallDamageResAdd',
    'carryWeightAdd',
    'carryWeightStrengthAdd',
    'unarmedDamageAdd',
]);

/** True for apparel EFFECTS entries that change stats rather than naming a described effect. */
export function isApparelStatOperation(effect: string) {
    return APPAREL_STAT_OPERATIONS.has(effect.split(':')[0] ?? '');
}

// TODO should not be string, string, but defined fields
function applyApparelEffect(modifiedData: ApparelItem, effectType: string, value: string) {
    switch (effectType) {
        // Resistances addition
        case 'physicalResAdd':
            modifiedData.PHYSICAL_RES = addValues(modifiedData.PHYSICAL_RES, value);
            break;
        case 'energyResAdd':
            modifiedData.ENERGY_RES = addValues(modifiedData.ENERGY_RES, value);
            break;
        case 'radiationResAdd':
            modifiedData.RADIATION_RES = addValues(modifiedData.RADIATION_RES, value);
            break;
        case 'meleeResAdd': // TODO This column doesn't exist
            modifiedData.MELEE_RES = addValues(modifiedData.MELEE_RES, value);
            break;
        case 'explosiveResAdd': // TODO This column doesn't exist
            modifiedData.EXPLOSIVE_RES = addValues(modifiedData.EXPLOSIVE_RES, value);
            break;
        case 'fallDamageResAdd': // TODO This column doesn't exist
            modifiedData.FALL_DAMAGE_RES = addValues(modifiedData.FALL_DAMAGE_RES, value);
            break;

        // Other effects
        case 'carryWeightAdd':
            modifiedData.CARRY_WEIGHT_BONUS = addValues(
                modifiedData.CARRY_WEIGHT_BONUS ?? 0,
                value,
            );
            break;
        case 'carryWeightStrengthAdd':
            modifiedData.CARRY_WEIGHT_STRENGTH_BONUS = addValues(
                modifiedData.CARRY_WEIGHT_STRENGTH_BONUS ?? 0,
                value,
            );
            break;
        case 'unarmedDamageAdd': // TODO This column doesn't exist
            modifiedData.UNARMED_DAMAGE = addValues(modifiedData.UNARMED_DAMAGE, value);
            break;
    }
    return modifiedData;
}

/**
 * Collapse weapon qualities after all additions and removals have been applied.
 * Contradictory qualities cancel pairwise, while duplicate non-contradictory
 * qualities collapse to one entry.
 */
export function normalizeWeaponQualities(weapon: WeaponItem): WeaponItem {
    const normalized: string[] = [];
    const normalizedSet = new Set<string>();
    const processedGroups = new Set<string>();
    const qualityCounts = new Map<string, number>();

    for (const quality of weapon.QUALITIES) {
        qualityCounts.set(quality, (qualityCounts.get(quality) ?? 0) + 1);
    }

    for (const quality of weapon.QUALITIES) {
        const counterpart = mutuallyExclusiveQualities[quality];
        if (!counterpart) {
            if (!normalizedSet.has(quality)) {
                normalized.push(quality);
                normalizedSet.add(quality);
            }
            continue;
        }

        const groupKey =
            quality < counterpart ? `${quality}|${counterpart}` : `${counterpart}|${quality}`;
        if (processedGroups.has(groupKey)) {
            continue;
        }
        processedGroups.add(groupKey);

        const qualityCount = qualityCounts.get(quality) ?? 0;
        const counterpartCount = qualityCounts.get(counterpart) ?? 0;
        const remaining = qualityCount - counterpartCount;
        const winner = remaining > 0 ? quality : remaining < 0 ? counterpart : undefined;
        if (winner && !normalizedSet.has(winner)) {
            normalized.push(winner);
            normalizedSet.add(winner);
        }
    }

    weapon.QUALITIES = normalized;
    return weapon;
}

/**
 * Parse and apply a single effect from mod EFFECTS array
 * @param {Object} modifiedData - Item data being modified
 * @param {string} effect - Effect string (e.g., "damageAdd:1", "qualityAdd:qualitySpecialAdds:weaponBayonet")
 */
export function applyEffect(modifiedData: WeaponItem, effect: string): WeaponItem;
export function applyEffect(modifiedData: ApparelItem, effect: string): ApparelItem;
export function applyEffect(
    modifiedData: WeaponItem | ApparelItem,
    effect: string,
): WeaponItem | ApparelItem;
export function applyEffect(
    modifiedData: WeaponItem | ApparelItem,
    effect: string,
): WeaponItem | ApparelItem {
    const [effectType, ...valueParts] = effect.split(':');
    const value = valueParts.join(':'); // Rejoin in case value contains ':'
    if (!effectType) {
        return modifiedData;
    }

    if (isType(modifiedData, 'weapon')) {
        modifiedData = applyWeaponEffect(modifiedData, effectType, value);
    } else if (isType(modifiedData, 'apparel')) {
        modifiedData = applyApparelEffect(modifiedData, effectType, value);
    }
    switch (effectType) {
        // Quality/Effect additions
        case 'effectAdd': {
            // Check if the effect carries a numeric rating (e.g. effectPiercing:2)
            const colonIdx = value.lastIndexOf(':');
            const numericPart = colonIdx === -1 ? Number.NaN : Number(value.slice(colonIdx + 1));
            if (!Number.isNaN(numericPart) && colonIdx !== -1) {
                // Numeric effect: stack with any existing effect that shares the same prefix
                const effectPrefix = value.slice(0, colonIdx + 1); // e.g. "effectPiercing:"
                const existingIdx = modifiedData.EFFECTS.findIndex(e => e.startsWith(effectPrefix));
                if (existingIdx === -1) {
                    modifiedData.EFFECTS = [...modifiedData.EFFECTS, value];
                } else {
                    const existingNum =
                        Number(modifiedData.EFFECTS[existingIdx]!.slice(effectPrefix.length)) || 0;
                    const newEffects = [...modifiedData.EFFECTS];
                    newEffects[existingIdx] =
                        `${value.slice(0, colonIdx)}:${existingNum + numericPart}`;
                    modifiedData.EFFECTS = newEffects;
                }
                // Non-numeric effect: add if not already present
            } else if (!modifiedData.EFFECTS.includes(value)) {
                modifiedData.EFFECTS = [...modifiedData.EFFECTS, value];
            }
            break;
        }
        case 'effectRemove':
            modifiedData.EFFECTS = modifiedData.EFFECTS.filter(
                e => e !== value && !e.startsWith(value + ':'),
            );
            break;
    }
    return modifiedData;
}

const applyMods = (
    itemData: WeaponItem | ApparelItem,
    modsData: (ModItem | LegendaryEffect)[],
): typeof itemData => {
    const effects = modsData.flatMap(mod => mod.EFFECTS);
    const orderedEffects = effects.toSorted(
        (left, right) => getEffectPhase(left) - getEffectPhase(right),
    );

    for (const effect of orderedEffects) {
        itemData = applyEffect(itemData, effect);
    }
    return itemData;
};
/**
 * Get item data with mods applied
 */
export function getModdedItemData(
    characterItem: CharacterItem | null | undefined,
): WeaponItem | ApparelItem | null {
    if (!characterItem) {
        return null;
    }
    const itemData = getItemDefinition(characterItem);
    if (!isType(itemData, 'weapon') && !isType(itemData, 'apparel')) {
        return null;
    }

    let baseItemData = {
        ...itemData,
        EFFECTS: [...itemData.EFFECTS],
        ...(isType(itemData, 'weapon') ? { QUALITIES: [...itemData.QUALITIES] } : {}),
    };
    if (isType(baseItemData, 'apparel')) {
        // Base apparel may carry stat operations (e.g. carryWeightAdd:2.5) next to effect ids.
        baseItemData = baseItemData.EFFECTS.filter(isApparelStatOperation).reduce(
            (data, effect) => applyEffect(data, effect),
            baseItemData,
        );
    }

    if (characterItem.mods.length === 0) {
        return baseItemData;
    }

    const modsData = [
        ...characterItem.mods.map(modId => allItems[modId]).filter(mod => isType(mod, 'mod')),
        ...characterItem.mods.map(modId => legendaryEffects[modId]).filter(e => e !== undefined),
    ];

    const isApparel = isType(itemData, 'apparel');
    let materialMultiplier = 1;
    if (isApparel) {
        const isTorsoArmor =
            itemData.LOCATIONS_COVERED.includes('torso') && itemData.LOCATIONS_COVERED.length === 1;
        materialMultiplier = isTorsoArmor ? 2 : 1;
    }
    const getValue = (modData: ModItem | LegendaryEffect, value: number | '-') => {
        const isMaterialMod = 'CATEGORY' in modData && modData.CATEGORY === 'modSlotMaterial';
        const multiplier = isMaterialMod ? materialMultiplier : 1;
        return (Number(value) || 0) * multiplier;
    };

    // Wanderer's DLC: a Legendary Item has 5 times the base cost and is 2 rarity higher (max 6).
    // The mods add their cost on top of the multiplied base.
    const isLegendary = characterItem.mods.some(modId => legendaryEffects[modId] !== undefined);
    const LEGENDARY_COST_MULTIPLIER = 5;
    const LEGENDARY_RARITY_BONUS = 2;
    const MAX_RARITY = 6;

    const baseCost = Number(itemData.COST) || 0;
    const COST =
        itemData.COST === '-'
            ? '-'
            : modsData.reduce(
                  (total, mod) => total + getValue(mod, { COST: 0, ...mod }.COST),
                  isLegendary ? baseCost * LEGENDARY_COST_MULTIPLIER : baseCost,
              );
    const RARITY =
        itemData.RARITY === '-' || !isLegendary
            ? itemData.RARITY
            : Math.min(MAX_RARITY, itemData.RARITY + LEGENDARY_RARITY_BONUS);
    const WEIGHT =
        itemData.WEIGHT === '-'
            ? '-'
            : modsData.reduce(
                  (total, mod) => total + getValue(mod, { WEIGHT: 0, ...mod }.WEIGHT),
                  Number(itemData.WEIGHT) || 0,
              );

    const modifiedData = applyMods(
        {
            ...baseItemData,
            COST,
            WEIGHT,
            RARITY,
        },
        modsData,
    );

    return isType(modifiedData, 'weapon') ? normalizeWeaponQualities(modifiedData) : modifiedData;
}
