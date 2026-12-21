/**
 * Crafting rules (Core pp. 210-212): whether a recipe is known, what it needs, how hard the test
 * is, and the inventory change of a craft.
 *
 * - The test is INT + the recipe's skill; difficulty = Complexity − skill rank, minimum 0.
 *   At difficulty 0 the craft may succeed without rolling.
 * - Common recipes are known by everyone, Uncommon ones need their perks. A Rare recipe that lists
 *   perks is taught by them; one without perks is granted by the GM, which the app cannot know:
 *   it stays craftable and the UI marks it (`needsGm`), so the player decides.
 * - A failed test at a chemistry or cooking station still uses up the ingredients.
 *
 * Ingredients must be the exact item: no material substitutes yet.
 */
import type { CharacterItem, RawCharacter } from '@/features/character/model/types.ts';
import { calculatePerks, type PerkId } from '@/features/character/feats/perks.ts';
import type { SkillType } from '@/features/character/model/skills.ts';
import { perkRank } from '@/features/character/feats/utils.ts';
import { addItem } from '@/features/character/save/inventoryOps.ts';
import type { PerkRequirement, Recipe } from '@/features/crafting/recipes.ts';

/** What crafting reads from a character: skill ranks, perks and the saved inventory. */
export interface CraftingCharacter {
    skills: Record<SkillType, number>;
    perks: PerkId[];
    /** The saved stacks (`rawCharacter.items`), not the calculated display list. */
    items: CharacterItem[];
}

export interface IngredientStatus {
    id: string;
    required: number;
    owned: number;
}

export interface RecipeStatus {
    /** Perks and recipe rarity allow it. */
    known: boolean;
    /** Perk requirements the character does not meet. */
    missingPerks: PerkRequirement[];
    ingredients: IngredientStatus[];
    hasIngredients: boolean;
    difficulty: number;
    /** An item recipe that is known and has every ingredient. Mod recipes are never craftable. */
    canCraft: boolean;
}

/** Difficulty of the INT + skill test: Complexity minus the skill rank, minimum 0. */
export function getCraftDifficulty(recipe: Recipe, skills: Record<SkillType, number>): number {
    return Math.max(0, recipe.complexity - (skills[recipe.skill] ?? 0));
}

export function getMissingPerks(recipe: Recipe, perks: PerkId[]): PerkRequirement[] {
    return recipe.perks.filter(({ perk, rank }) => perkRank(perks, perk) < rank);
}

/** Known when its perks are met. A Rare recipe without perks counts as known (see `needsGm`). */
export function isRecipeKnown(recipe: Recipe, perks: PerkId[]): boolean {
    return getMissingPerks(recipe, perks).length === 0;
}

/** A Rare recipe that no perk teaches: only the GM grants it. */
export function needsGm(recipe: Recipe): boolean {
    return recipe.rarity === 'rare' && recipe.perks.length === 0;
}

/** Whether the ingredients are used up when the test fails (chemistry and cooking stations). */
export function consumesOnFailure(recipe: Recipe): boolean {
    return recipe.station === 'stationChemistry' || recipe.station === 'stationCooking';
}

/** Stacks that can be spent as ingredients: plain copies, not equipped, modded or granted. */
export function isSpendableStack(item: CharacterItem): boolean {
    return !item.grantedBy && !item.equipped && item.mods.length === 0;
}

export function getOwnedQuantity(items: CharacterItem[], itemId: string): number {
    return items
        .filter(item => item.id === itemId && isSpendableStack(item))
        .reduce((sum, item) => sum + item.quantity, 0);
}

export function getRecipeStatus(recipe: Recipe, character: CraftingCharacter): RecipeStatus {
    const missingPerks = getMissingPerks(recipe, character.perks);
    const known = isRecipeKnown(recipe, character.perks);
    const ingredients = recipe.ingredients.map(({ id, quantity }) => ({
        id,
        required: quantity,
        owned: getOwnedQuantity(character.items, id),
    }));
    const hasIngredients = ingredients.every(({ required, owned }) => owned >= required);
    return {
        known,
        missingPerks,
        ingredients,
        hasIngredients,
        difficulty: getCraftDifficulty(recipe, character.skills),
        canCraft: recipe.kind === 'item' && known && hasIngredients,
    };
}

/** Removes `quantity` copies of `itemId` from the spendable stacks, in saved order. */
function spend(items: CharacterItem[], itemId: string, quantity: number): CharacterItem[] {
    let remaining = quantity;
    return items.flatMap(item => {
        if (remaining === 0 || item.id !== itemId || !isSpendableStack(item)) {
            return [item];
        }
        const spent = Math.min(item.quantity, remaining);
        remaining -= spent;
        return item.quantity === spent ? [] : [{ ...item, quantity: item.quantity - spent }];
    });
}

/**
 * The inventory change of a craft whose test `succeeded` or not, on the latest save (the `prev`
 * of an updater). Success spends the ingredients and adds the result; failure spends them only
 * at a chemistry or cooking station. Returns null, changing nothing, for a mod recipe, an
 * unknown recipe or missing ingredients.
 */
export function craftItem(
    save: RawCharacter,
    recipe: Recipe,
    succeeded: boolean,
): Pick<RawCharacter, 'items'> | null {
    // Active perks only, as the UI shows them: a perk whose requirements are no longer met
    // stays in the save but does not teach its recipes.
    const status = getRecipeStatus(recipe, { ...save, perks: calculatePerks(save) });
    if (!status.canCraft) {
        return null;
    }
    if (!succeeded && !consumesOnFailure(recipe)) {
        return { items: save.items };
    }
    const items = recipe.ingredients.reduce(
        (current, { id, quantity }) => spend(current, id, quantity),
        save.items,
    );
    if (!succeeded) {
        return { items };
    }
    return {
        items: addItem(
            { ...save, items },
            { id: recipe.result, quantity: recipe.quantity, mods: [], equipped: false },
        ).items!,
    };
}
