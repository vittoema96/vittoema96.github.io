import type { TFunction } from 'i18next';
import type { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { allItems } from '@/data/index.ts';
import { isType } from '@/features/item/utils.ts';

/** Sentinel returned by t() when a descriptor key doesn't exist */
const DESCRIPTOR_MISSING = '__NO_DESCRIPTOR__';

/**
 * Grammatical genders, the default first. A descriptor writes the endings that agree with the
 * item's name in this order: "Potenziat[o/a]". A language with more genders adds them at the end.
 */
const GENDERS = ['m', 'f'];
const GENDER_ENDINGS = /\[([^[\]/]*(?:\/[^[\]/]*)+)\]/g;

/** Resolves the endings of a descriptor; a gender without its own ending takes the first one. */
function applyGender(descriptor: string, gender: string): string {
    return descriptor.replace(GENDER_ENDINGS, (_match, endings: string) => {
        const forms = endings.split('/');
        return forms[GENDERS.indexOf(gender)] ?? forms[0]!;
    });
}

/**
 * Core logic for building a display name with stock rename + mod descriptors.
 * @param baseName - Starting name (already resolved)
 * @param mods - Array of mod IDs
 * @param side - Optional side key
 * @param t - Translation function
 */
function buildModdedDisplayName(
    baseName: string,
    id: string,
    mods: string[],
    side: string | undefined,
    t: TFunction,
): string {
    let name = baseName;
    // Missing in languages without genders and for the default gender
    let genderKey = `${id}Gender`;

    // Stock mod rename
    const hasStockMod = mods.some(m => {
        const modData = allItems[m];
        return isType(modData, 'mod') && modData.CATEGORY === 'modSlotStock';
    });
    if (hasStockMod && id) {
        const stockNameKey = `${id}StockName`;
        const stockName = t(stockNameKey, {
            defaultValue: DESCRIPTOR_MISSING,
            postProcess: false,
        } as any) as string;
        if (stockName !== DESCRIPTOR_MISSING) {
            name = stockName;
            genderKey = `${id}StockGender`;
        }
    }

    if (side) {
        name = `${name} (${t(side)})`;
    }

    // Apply mod descriptors
    const gender = t(genderKey, { defaultValue: '', postProcess: false } as any) as string;
    let displayName = name;
    let modsWithoutDescriptor = 0;

    for (const modId of mods) {
        if (modId === 'modRobotStandardPlating') {
            continue;
        }

        const descriptorKey = `${modId}Descriptor`;
        const descriptor = t(descriptorKey, {
            name: displayName,
            defaultValue: DESCRIPTOR_MISSING,
            postProcess: false,
        } as any) as string;

        if (descriptor === DESCRIPTOR_MISSING) {
            modsWithoutDescriptor++;
        } else {
            displayName = applyGender(descriptor, gender);
        }
    }

    if (modsWithoutDescriptor > 0) {
        return `${displayName} [+${modsWithoutDescriptor}]`;
    }

    return displayName;
}

/**
 * Get display name for item, applying mod descriptor templates.
 * Uses custom name if set — in that case descriptors are NOT applied,
 * only a `[+N]` suffix for equipped mods.
 */
export function getDisplayName(item: CharacterItem | CustomItem, t: TFunction) {
    if (!item) {
        return '';
    }
    const filledItem = {
        id: '',
        side: undefined,
        mods: [] as string[],
        ...item,
    };

    // Custom name: show as-is with [+N] for mods
    if (filledItem.customName) {
        return filledItem.customName;
    }

    return buildModdedDisplayName(
        t(filledItem.id),
        filledItem.id,
        filledItem.mods,
        filledItem.side,
        t,
    );
}

/**
 * Returns the canonical display name of an item, ignoring any custom name.
 * Always applies stock rename + mod descriptors.
 * For pure custom items (no database id), returns the i18n key "customItem".
 */
export function getCanonicalDisplayName(item: CharacterItem | CustomItem, t: TFunction) {
    if (!item) {
        return '';
    }

    if (!('id' in item) || !item.id) {
        return t('customItem');
    }
    // A custom weapon, apparel or aid has no stock name: its name is the custom name
    if (item.definition) {
        return item.customName ?? t('customItem');
    }

    const filledItem = {
        side: undefined,
        ...item,
    };

    return buildModdedDisplayName(
        t(filledItem.id),
        filledItem.id,
        filledItem.mods,
        filledItem.side,
        t,
    );
}
