import { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import { AidItem, AmmoItem, BaseItem, LegendaryEffect, ModItem } from '@/features/item/types.ts';
import { PerkData, PerkId } from '@/features/character/feats/perks.ts';
import { TraitData, TraitId } from '@/features/character/feats/traits.ts';
import { SkillType } from '@/features/character/model/skills.ts';

export interface CompanionPerkData {
    ID: string;
}
export type RecipeStation = 'stationChemistry' | 'stationCooking';
export type RecipeRarity = 'common' | 'uncommon' | 'rare';

/** A crafting recipe (`data/sources/recipes/*.csv`). PERKS are `perkId:rank`, INGREDIENTS `itemId:quantity`. */
export interface RecipeData {
    ID: string;
    RESULT: string;
    QUANTITY: number;
    STATION: RecipeStation;
    COMPLEXITY: number;
    SKILL: SkillType;
    PERKS: string[];
    RECIPE_RARITY: RecipeRarity;
    INGREDIENTS: string[];
    SOURCE: string;
}

export interface GameDatabaseType {
    weapon: Record<string, WeaponItem>;
    apparel: Record<string, ApparelItem>;
    aid: Record<string, AidItem>;
    ammo: Record<string, AmmoItem>;
    other: Record<string, BaseItem>;
    mod: Record<string, ModItem>;
    perks: Record<PerkId, PerkData>;
    companionPerks: Record<string, CompanionPerkData>;
    traits: Record<TraitId, TraitData>;
    legendaryEffects: Record<string, LegendaryEffect>;
    recipes: Record<string, RecipeData>;
}
