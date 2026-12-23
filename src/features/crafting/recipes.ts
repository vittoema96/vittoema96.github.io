/**
 * Crafting recipes as one shape: the item recipes of `data/sources/recipes` (chemistry and
 * cooking) and the mod recipes derived from the mod data (`SKILL`, `PERKS`, `COMPLEXITY`,
 * `RARITY` = recipe rarity 1/2/3) with the Complexity → materials table.
 */
import { apparel, mod as modData, recipes as recipeData, weapon } from '@/data/index.ts';
import type { RecipeData, RecipeRarity } from '@/data/types.ts';
import type { PerkId } from '@/features/character/feats/perks.ts';
import type { SkillType } from '@/features/character/model/skills.ts';
import { MOD_RARITY_NAMES } from '@/features/item/types.ts';
import { isUnacquirable } from '@/features/item/utils.ts';

/**
 * Every workbench of the manuals (Core p.211), in the order the crafting tab lists them, after
 * `stationNone` for recipes made without one (the cooking station itself, Core p.216).
 */
export const CRAFTING_STATIONS = [
    'stationNone',
    'stationChemistry',
    'stationCooking',
    'stationWeapons',
    'stationArmor',
    'stationPowerArmor',
    'stationRobot',
] as const;

export type CraftingStation = (typeof CRAFTING_STATIONS)[number];

export interface RecipeIngredient {
    id: string;
    quantity: number;
}

export interface PerkRequirement {
    perk: PerkId;
    rank: number;
}

export interface Recipe {
    id: string;
    /** `item` recipes make an inventory item; `mod` recipes are not crafted (yet). */
    kind: 'item' | 'mod';
    /** Item or mod ID. */
    result: string;
    quantity: number;
    station: CraftingStation;
    complexity: number;
    skill: SkillType;
    perks: PerkRequirement[];
    rarity: RecipeRarity;
    ingredients: RecipeIngredient[];
}

const COMMON = 'miscCommonJunkMaterials';
const UNCOMMON = 'miscUncommonJunkMaterials';
const RARE = 'miscRareJunkMaterials';

/** Core p.213: materials for recipes that list none, by Complexity (rows 1 to 7+). */
const COMPLEXITY_MATERIALS: readonly (readonly [number, number, number])[] = [
    [2, 0, 0],
    [3, 0, 0],
    [4, 2, 0],
    [5, 3, 0],
    [6, 4, 2],
    [7, 5, 3],
    [8, 6, 4],
];

/** Common, uncommon and rare materials for a Complexity (below 1 uses row 1, above 7 row 7+). */
export function getComplexityMaterials(complexity: number): RecipeIngredient[] {
    const row = Math.min(Math.max(Math.floor(complexity), 1), COMPLEXITY_MATERIALS.length) - 1;
    const [common, uncommon, rare] = COMPLEXITY_MATERIALS[row]!;
    return (
        [
            [COMMON, common],
            [UNCOMMON, uncommon],
            [RARE, rare],
        ] as const
    )
        .filter(([, quantity]) => quantity > 0)
        .map(([id, quantity]) => ({ id, quantity }));
}

/** Splits `id:number` (perk ranks, ingredient quantities). */
function parseRef(ref: string): [string, number] {
    const at = ref.lastIndexOf(':');
    return [ref.slice(0, at), Number(ref.slice(at + 1))];
}

function parsePerks(perks: readonly string[]): PerkRequirement[] {
    return perks.map(entry => {
        const [perk, rank] = parseRef(entry);
        return { perk: perk as PerkId, rank };
    });
}

function fromRecipeData(data: RecipeData): Recipe {
    return {
        id: data.ID,
        kind: 'item',
        result: data.RESULT,
        quantity: data.QUANTITY,
        station: data.STATION,
        complexity: data.COMPLEXITY,
        skill: data.SKILL,
        perks: parsePerks(data.PERKS),
        rarity: data.RECIPE_RARITY,
        ingredients: data.INGREDIENTS.map(entry => {
            const [id, quantity] = parseRef(entry);
            return { id, quantity };
        }),
    };
}

const modsOf = (items: Record<string, { AVAILABLE_MODS?: string[] }>) =>
    new Set(Object.values(items).flatMap(item => item.AVAILABLE_MODS ?? []));
const WEAPON_MODS = modsOf(weapon);
const APPAREL_MODS = modsOf(apparel);

/**
 * The recipe of a mod, or undefined when the mod has none: no complexity or recipe rarity
 * (`-`), no skill, unacquirable, or offered by no weapon or apparel. Not listed anywhere yet: mods are crafted onto an item,
 * which the app does not do.
 */
export function getModRecipe(modId: string): Recipe | undefined {
    const data = modData[modId];
    if (
        !data ||
        typeof data.COMPLEXITY !== 'number' ||
        data.RARITY === '-' ||
        !data.SKILL ||
        isUnacquirable(modId)
    ) {
        return undefined;
    }
    let station: CraftingStation;
    if (WEAPON_MODS.has(modId)) {
        station = 'stationWeapons';
    } else if (APPAREL_MODS.has(modId)) {
        station = data.CATEGORY === 'modSlotRobotPlating' ? 'stationRobot' : 'stationArmor';
    } else {
        return undefined;
    }
    return {
        id: `recipe${modId[0]!.toUpperCase()}${modId.slice(1)}`,
        kind: 'mod',
        result: modId,
        quantity: 1,
        station,
        complexity: data.COMPLEXITY,
        skill: data.SKILL,
        perks: parsePerks(data.PERKS),
        rarity: MOD_RARITY_NAMES[data.RARITY] as RecipeRarity,
        ingredients: getComplexityMaterials(data.COMPLEXITY),
    };
}

const ITEM_RECIPES: readonly Recipe[] = Object.values(recipeData).map(fromRecipeData);

/** Every recipe the crafting tab lists (item recipes only). */
export function getAllRecipes(): readonly Recipe[] {
    return ITEM_RECIPES;
}

export function getStationRecipes(station: CraftingStation): Recipe[] {
    return ITEM_RECIPES.filter(recipe => recipe.station === station);
}
