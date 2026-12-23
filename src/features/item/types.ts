import type { PerkId } from '@/features/character/feats/perks.ts';
import type { SkillType } from '@/features/character/model/skills.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import type { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';

// *---- ITEM TYPES ----*
export const ITEM_TYPES = ['weapon', 'apparel', 'aid', 'ammo', 'other', 'mod'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

// *---- ITEM CATEGORIES ----*
// arrays
export const WEAPON_CATEGORIES = [
    'smallGuns',
    'bigGuns',
    'energyWeapons',
    'meleeWeapons',
    'explosives',
    'throwing',
    'unarmed',
    'bows',
] as const;
export const APPAREL_CATEGORIES = [
    'clothing',
    'headgear',
    'outfit',
    'backpack', // no body location: worn alongside any other apparel
    'armor',
    'raiderArmor',
    'leatherArmor',
    'metalArmor',
    'combatArmor',
    'syntheticArmor',
    'vaultTecSecurity',
    'robotPart',
    // Wanderers DLC armor categories
    'scoutArmor',
    'marineArmor',
    'legionaryArmor',
    'woodArmor',

    // Power Armor pieces and the frame they are mounted on (ARMOR_SET 'frame')
    'powerArmor',
] as const;
export const AID_CATEGORIES = ['food', 'drinks', 'chems', 'misc'] as const;
export const AMMO_CATEGORIES = ['ammo'] as const;
export const OTHER_CATEGORIES = ['misc', 'junk', 'magazine', 'rareBook', 'custom'] as const;
// A mod's category is the slot it occupies: one mod per category on an item.
export const MOD_CATEGORIES = [
    'modSlotBallisticWeave',
    'modSlotBarrel',
    'modSlotCapacitor',
    'modSlotConcentrate',
    'modSlotContainer',
    'modSlotDish',
    'modSlotFrame',
    'modSlotFuel',
    'modSlotGrip',
    'modSlotImprovement',
    'modSlotMagazine',
    'modSlotMaterial',
    'modSlotMelee',
    'modSlotMuzzle',
    'modSlotNozzle',
    'modSlotPropellantTank',
    'modSlotReceiver',
    'modSlotRobotArm',
    'modSlotRobotArmor',
    'modSlotRobotModule',
    'modSlotRobotPlating',
    'modSlotSight',
    'modSlotStock',
    'modSlotUnderarmorLining',
    'modSlotVaultSuit',
] as const;

// types
export type WeaponCategory = (typeof WEAPON_CATEGORIES)[number];
export type ApparelCategory = (typeof APPAREL_CATEGORIES)[number];

/** Where a piece of apparel is worn: under or over the other pieces, or both (takes every layer). */
export const APPAREL_LAYERS = ['under', 'over', 'both'] as const;
export type ApparelLayer = (typeof APPAREL_LAYERS)[number];
export type AidCategory = (typeof AID_CATEGORIES)[number];
export type AmmoCategory = (typeof AMMO_CATEGORIES)[number];
export type OtherCategory = (typeof OTHER_CATEGORIES)[number];
export type ModCategory = (typeof MOD_CATEGORIES)[number];

export const ITEM_CATEGORIES = [
    ...WEAPON_CATEGORIES,
    ...APPAREL_CATEGORIES,
    ...AID_CATEGORIES,
    ...AMMO_CATEGORIES,
    ...OTHER_CATEGORIES,
    ...MOD_CATEGORIES,
];
export type ItemCategory =
    | WeaponCategory
    | ApparelCategory
    | AidCategory
    | AmmoCategory
    | OtherCategory
    | ModCategory;

// *---- MAP TYPE -> CATEGORIES ----*
export const ITEM_TYPE_MAP: Record<ItemType, readonly ItemCategory[]> = {
    weapon: WEAPON_CATEGORIES,
    apparel: APPAREL_CATEGORIES,
    aid: AID_CATEGORIES,
    ammo: AMMO_CATEGORIES,
    mod: MOD_CATEGORIES,
    other: OTHER_CATEGORIES,
};

// **---- Body parts ----**

const _BODY_PARTS = ['head', 'leftArm', 'rightArm', 'torso', 'leftLeg', 'rightLeg'] as const;
export type BodyPart = (typeof _BODY_PARTS)[number];
export const BODY_PARTS: Set<BodyPart> = new Set(_BODY_PARTS);
export const BODY_PART_LIST: readonly BodyPart[] = _BODY_PARTS;

const _MR_HANDY_PARTS = [
    'robotPartOptics',
    'robotPartBody',
    'robotPartArms',
    'robotPartThrusters',
] as const;
export type MrHandyPart = (typeof _MR_HANDY_PARTS)[number];
export const MR_HANDY_PARTS: Set<MrHandyPart> = new Set(_MR_HANDY_PARTS);

/** The Securitron's hit locations: a single wheel in place of the legs. */
export const SECURITRON_PARTS: Set<BodyPart | 'robotPartWheel'> = new Set([
    'head',
    'leftArm',
    'rightArm',
    'torso',
    'robotPartWheel',
]);

export type GenericBodyPart = BodyPart | MrHandyPart | 'robotPartWheel';

export const LEFT = 'left';
export const RIGHT = 'right';
export type Side = typeof LEFT | typeof RIGHT;

// **---- Items ----**

export interface BaseItem {
    ID: string;
    TYPE: ItemType;
    CATEGORY: ItemCategory;
    TAGS?: string[];

    WEIGHT: number | '-'; // WEIGHT is in Kg!!
    COST: number | '-';
    RARITY: number | '-';
}

// TODO needed? probably, but might have to change name / location of type definition
export type ModSlot =
    | 'barrel'
    | 'magazine'
    | 'receiver'
    | 'stock'
    | 'sight'
    | 'muzzle'
    | 'grip'
    | 'material'
    | 'lining'
    | 'weave'
    | 'misc';

export const DAMAGE_TYPES = ['physical', 'energy', 'radiation'] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];
export type DamageResistanceMap = Record<DamageType, number>;

// Comune a Weapons, Apparel, Mods
export interface ItemWithEffects extends BaseItem {
    EFFECTS: string[]; // JSON array
}

export interface AidItem extends BaseItem {
    CATEGORY: AidCategory;
    DURATION: 'durationInstant' | 'durationShort' | 'durationLasting';
    ADDICTIVE: number | null;
    HP_GAIN: number | null;
    RADIOACTIVE: number | null;
}

export type PerkWithRank = `${PerkId}:${number}`;

export interface ModItem extends ItemWithEffects {
    CATEGORY: ModCategory;
    SKILL: SkillType | null; // null for robot platings, which are not installed with a skill
    PERKS: PerkWithRank[]; // JSON array // TODO should be perk type
    /** Recipe complexity: crafting difficulty and materials; '-' when not craftable. */
    COMPLEXITY: number | '-';
    /** Recipe rarity, how the recipe is learned; '-' when the manuals give no recipe. */
    RARITY: ModRarity | '-';
}

/**
 * Recipe rarity (Corebook p.210): common recipes are known to everyone, uncommon ones come with
 * the perks the recipe lists, rare ones only from the GM. Saved as 1/2/3, shown by name.
 */
export const MOD_RARITIES = [1, 2, 3] as const;
export type ModRarity = (typeof MOD_RARITIES)[number];
export const MOD_RARITY_NAMES: Record<ModRarity, string> = {
    1: 'common',
    2: 'uncommon',
    3: 'rare',
};

export interface AmmoItem extends BaseItem {
    TYPE: 'ammo';
    CATEGORY: AmmoCategory;
}

export type Item = WeaponItem | ApparelItem | AidItem | AmmoItem | ModItem | BaseItem;

/**
 * Id of a stack whose data is its own `definition` (a custom weapon, apparel or aid), not a
 * database entry. It never matches an entry of the database.
 */
export const CUSTOM_DEFINITION_ID = 'customDefinition';

/** Item data a custom weapon, apparel or aid carries on its stack (see CUSTOM_DEFINITION_ID). */
export type ItemDefinition = WeaponItem | ApparelItem | AidItem;
// Mod slots for weapon/armor modifications
export const MOD_SLOTS = Object.freeze({
    BARREL: 'barrel' as ModSlot,
    MAGAZINE: 'magazine' as ModSlot,
    RECEIVER: 'receiver' as ModSlot,
    STOCK: 'stock' as ModSlot,
    SIGHT: 'sight' as ModSlot,
    MUZZLE: 'muzzle' as ModSlot,
    GRIP: 'grip' as ModSlot,
    MATERIAL: 'material' as ModSlot,
    LINING: 'lining' as ModSlot,
    WEAVE: 'weave' as ModSlot,
    MISC: 'misc' as ModSlot,
});

export interface LegendaryEffect {
    ID: string;
    FOR_TYPE: ItemType;
    FOR_CATEGORY: ItemCategory[];
    EFFECTS: string[];
}
