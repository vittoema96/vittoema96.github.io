import { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import { AidItem, AmmoItem, BaseItem, LegendaryEffect, ModItem } from '@/features/item/types.ts';
import { PerkData, PerkId } from '@/features/character/feats/perks.ts';
import { TraitData, TraitId } from '@/features/character/feats/traits.ts';

export interface CompanionPerkData {
    ID: string;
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
}
