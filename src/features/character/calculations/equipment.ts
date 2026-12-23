import type { Character, CharacterItem } from '@/features/character/model/types.ts';
import type { Item, WeaponCategory } from '@/features/item/types.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import {
    applyEffect,
    getModdedItemData,
    normalizeWeaponQualities,
} from '@/features/item/effects.ts';
import { getItemDefinition, isType } from '@/features/item/utils.ts';
import { mapItemLocations } from '@/features/item/apparel.ts';
import { apparel } from '@/data/index.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import { getDynamicLegendaryEffects } from '@/features/item/dynamicLegendaryEffects.ts';
import type { PerkId } from '@/features/character/feats/perks.ts';
import type { FeatSelection } from '@/features/character/feats/types.ts';
import {
    getAllowedApparelCategories,
    getWeaponItemEffects,
} from '@/features/character/feats/rules.ts';
import { getSpecialFromSkill, type SkillType } from '@/features/character/model/skills.ts';
import type { SpecialType } from '@/features/character/model/special.ts';

/**
 * Maps a weapon category to its corresponding skill.
 * Bows use Athletics rather than a skill with the same category name.
 */
export function getSkillForWeaponCategory(category: WeaponCategory): SkillType {
    return category === 'bows' ? 'athletics' : category;
}

/**
 * Maps a weapon category to the SPECIAL attribute used by its skill.
 * Bows use Agility because Athletics uses Agility for this weapon rule.
 */
export function getSpecialForWeaponCategory(category: WeaponCategory): SpecialType {
    return category === 'bows'
        ? 'agility'
        : getSpecialFromSkill(getSkillForWeaponCategory(category));
}

/** The SPECIAL a weapon attacks with: its category's one, Endurance for a robot's self-destruct. */
export function getSpecialForWeapon(
    weapon: Pick<WeaponItem, 'CATEGORY' | 'QUALITIES'>,
): SpecialType {
    return weapon.QUALITIES.includes('qualitySelfDestruct')
        ? 'endurance'
        : getSpecialForWeaponCategory(weapon.CATEGORY);
}

export function getModifiedItemData(
    item: CharacterItem | null | undefined,
    perks: PerkId[] = [],
    inventoryItems: CharacterItem[] = [],
    activeEffects: readonly string[] = [],
) {
    const data = getModdedItemData(item);
    if (!isType(data, 'weapon')) {
        return data;
    }
    const featEffects = getWeaponItemEffects(data, perks, inventoryItems);
    const legendaryEffects = getDynamicLegendaryEffects(item?.mods ?? [], activeEffects);
    const modified = [...featEffects, ...legendaryEffects].reduce(
        (modified, effect) => applyEffect(modified, effect),
        data,
    );
    return normalizeWeaponQualities(modified);
}

/**
 * What a character's item shows and rolls with: its mods, the character's perks and active
 * effects (Junkie's), falling back to the plain definition. Cards, rows, sorting, trade and rolls
 * read items through this, so they never disagree.
 */
export function getCharacterItemData(
    item: CharacterItem,
    character: Pick<Character, 'perks' | 'items' | 'activeEffects'>,
) {
    return (
        getModifiedItemData(item, character.perks, character.items, character.activeEffects) ??
        getItemDefinition(item)
    );
}

/**
 * The body part items of a robot origin, which hold its plating, armor and modules: every robot
 * part whose locations are all in the origin's body. Empty for the other origins.
 */
export function getRobotPartIds(
    origin: Pick<Origin, 'isRobot' | 'bodyParts'> | undefined,
): ReadonlySet<string> {
    if (!origin?.isRobot) {
        return new Set();
    }
    return new Set(
        Object.values(apparel)
            .filter(
                data =>
                    data.CATEGORY === 'robotPart' &&
                    mapItemLocations(data.LOCATIONS_COVERED).every(part =>
                        origin.bodyParts.has(part),
                    ),
            )
            .map(data => data.ID),
    );
}

/**
 * Returns whether the selected origin and feats allow a character to equip an
 * apparel item. Robot compatibility is handled here so UI actions and save
 * reconciliation use the same rule.
 */
export function canEquipApparel(
    itemData: Item | null | undefined,
    selection: FeatSelection,
): boolean {
    if (!isType(itemData, 'apparel')) {
        return true;
    }

    if (itemData.CATEGORY === 'robotPart') {
        return selection.origin?.isRobot === true;
    }

    // A backpack is a utility item, not armor (Corebook p.183): the super mutant "armor made to
    // fit" limits leave it alone. Robots have no rule for it, and Mr Handy cannot wear gear built
    // for humans (p.148), so robots cannot wear one.
    if (itemData.CATEGORY === 'backpack') {
        return selection.origin?.isRobot !== true;
    }

    const allowedCategories = getAllowedApparelCategories(
        selection.perks,
        selection.traits,
        selection.origin,
    );
    if (selection.origin?.needsSpecializedArmor && allowedCategories === undefined) {
        return false;
    }
    return allowedCategories === undefined || allowedCategories.has(itemData.CATEGORY);
}
