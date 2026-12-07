import type { CharacterItem } from '@/features/character/model/types.ts';

/**
 * Legendary effects whose strength depends on the character, not only on the item.
 * Each one returns effect strings (same format as item EFFECTS) to add to the weapon.
 * They are derived at calculation time and never stored in the item's mods.
 */
const DYNAMIC_LEGENDARY_EFFECTS: Record<string, (activeEffects: readonly string[]) => string[]> = {
    // "+1 CD damage for each addiction you're suffering from"
    legendaryJunkie: activeEffects => {
        const addictions = activeEffects.filter(effect => effect.startsWith('effectAddicted:'));
        return addictions.length > 0 ? [`damageAdd:${addictions.length}`] : [];
    },
};

/** Effect strings that the item's dynamic legendary effects add for this character. */
export function getDynamicLegendaryEffects(
    mods: CharacterItem['mods'],
    activeEffects: readonly string[],
): string[] {
    return mods.flatMap(modId => DYNAMIC_LEGENDARY_EFFECTS[modId]?.(activeEffects) ?? []);
}
