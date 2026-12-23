import type { Origin, OriginId } from '@/features/character/origins/types.ts';
import type {
    DamageType,
    GenericBodyPart,
    ItemCategory,
    ItemDefinition,
    ItemType,
    Side,
} from '@/features/item/types.ts';
import type { PowerArmorState } from '@/features/item/powerArmor.ts';
import type { SpecialMap } from '@/features/character/model/special.ts';
import type { ImplantId } from '@/features/character/model/implants.ts';
import type { SkillType } from '@/features/character/model/skills.ts';
import type { PerkId } from '@/features/character/feats/perks.ts';
import type { TraitId } from '@/features/character/feats/traits.ts';
import type { CompanionData } from '@/features/character/model/companion.ts';
import type { Injury } from '@/features/character/model/injuries.ts';

// **---- Currency related ----**
export const CURRENCIES = ['caps', 'ncrDollars', 'legionDenarius', 'prewarMoney'] as const;
export type CurrencyType = (typeof CURRENCIES)[number];

// Default exchange rates: how many of each currency equals 1 Cap
// These are defaults that can be overridden by user in character data
export const DEFAULT_EXCHANGE_RATES: Record<CurrencyType, number> = {
    caps: 1,
    ncrDollars: 2.5, // 2.5 NCR Dollars = 1 Cap
    legionDenarius: 4, // 4 Legion Denarius = 1 Cap
    prewarMoney: 10, // 10 Pre-war Money = 1 Cap
};

// Type for user-configurable exchange rates (excludes caps which is always 1:1)
export type ExchangeRates = Record<Exclude<CurrencyType, 'caps'>, number>;

export interface CharacterItem {
    /**
     * Session handle of a saved stack: assigned in memory when the character is loaded (or the
     * stack is created), never written to storage or export files. Missing on items that are not
     * in a save (an item being added, grant templates, companion defaults). Virtual attacks of
     * the derived inventory have a `virtual:` uid that no inventory operation matches.
     */
    uid?: string | undefined;
    id: string;
    side?: Side | undefined;
    quantity: number;
    equipped?: boolean;
    mods: string[];
    customName?: string | undefined;
    grantedBy?: string | undefined;
    /**
     * Data of a custom weapon, apparel or aid, which has no database entry (`id` is
     * CUSTOM_DEFINITION_ID). Saved with the stack; read through getItemDefinition.
     */
    definition?: ItemDefinition | undefined;
    /** Power Armor piece: health points lost (missing = undamaged). */
    armorDamage?: number | undefined;
    /** Power Armor piece: damaged by a critical hit, even with health points left. */
    armorBroken?: boolean | undefined;
}

/**
 * Custom items created by the user
 * Stored separately from database items
 */
export interface CustomItem {
    /** Session handle, as on CharacterItem. */
    uid?: string | undefined;
    customName: string;
    quantity: number;

    ID?: undefined;
    COST: number;
    WEIGHT: number;
    RARITY: number;
    CATEGORY: ItemCategory;
    TYPE: ItemType;

    description?: string | undefined;
}

// Companion-specific types (same structure as Character, but with different stat names)
export const COMPANION_IDS = ['eyebot', 'dog', 'mrHandy', 'humanoid'] as const;
export type CompanionId = (typeof COMPANION_IDS)[number];

export interface RawCharacter {
    /** Stored format version (features/character/save/saveFormat.ts). */
    saveVersion: number;
    name?: string | undefined;
    partyCode?: string | null | undefined;
    localGroupAP?: number | undefined;
    memberId?: string | undefined;
    groupPA?:
        | {
              code: string;
              /** Legacy contribution (summed group PA), kept unchanged. */
              myPA: number;
              /** Group PA this character last set, and when (see features/party/groupSync.ts). */
              ap?: { value: number; at: number } | null | undefined;
              pending: boolean;
          }
        | null
        | undefined;
    level: number;
    origin?: OriginId;
    background?: string | undefined;

    caps: number;
    ncrDollars: number;
    legionDenarius: number;
    prewarMoney: number;
    exchangeRates: ExchangeRates;

    special: SpecialMap;
    skills: Record<SkillType, number>;
    specialties: SkillType[];
    traits: TraitId[];
    perks: PerkId[];
    /** Rare perks unlocked by reading a rare book: they can be taken, not owned yet. */
    unlockedRarePerks: PerkId[];
    /** Installed implants (house rule), one of each */
    implants: ImplantId[];
    /** Active character effects, as effect strings (e.g. `effectAddicted:chemBuffout`) */
    activeEffects: string[];

    currentLuck?: number | undefined;
    currentHp?: number | undefined;
    rads: number;
    maxHpBonus: number;
    /** Injuries, oldest first */
    injuries: Injury[];

    items: CharacterItem[];
    customItems: CustomItem[];

    mapCodes: string[];
    /** Ids of the item transfers and map reveals already received (newest last, bounded). */
    receivedTransfers: string[];
    activeCompanionId?: CompanionId | undefined;
    companions: Partial<Record<CompanionId, CompanionData>>; // Optional companion data
}

export interface Encumbrance {
    difficultyPenalty: number;
    initiativePenalty: number;
    cannotMove: boolean;
    strengthAgilityTestsFail: boolean;
}

export interface Character extends Omit<
    RawCharacter,
    'origin' | 'activeCompanionId' | 'saveVersion' | 'receivedTransfers'
> {
    origin: Origin;

    /**
     * `special` with the standing changes of traits (Hoarder, Hot Blooded): what tests and derived
     * values use. Perk requirements and allocation keep `special`.
     */
    effectiveSpecial: SpecialMap;

    skillPoints: number;
    specialPoints: number;
    /** How many implants the character can have (allocated Endurance - 4) */
    maxImplants: number;
    specialtyPoints: { generic: number; bonus: { remaining: number; skills: SkillType[] }[] };

    /** Max HP before the manual bonus and rads. */
    baseMaxHp: number;
    /** baseMaxHp + maxHpBonus (before rads). */
    maxHp: number;
    /** maxHp - rads. currentHp never exceeds it. */
    effectiveMaxHp: number;
    currentHp: number;
    maxLuck: number;
    currentLuck: number;
    poisonResistance: number;

    companion?: CompanionData | undefined; // Optional companion data

    maxWeight: number;
    currentWeight: number;
    encumbrance: Encumbrance | null;

    defense: number;
    initiative: number;
    meleeDamage: number;

    locationsDR: Record<GenericBodyPart, Record<DamageType, number>>;
    /** Worn Power Armor: frame and mounted pieces with their health points. */
    powerArmor: PowerArmorState;
}

export type RollerType = 'companion' | 'mysteriousStranger' | undefined;
