import { z } from 'zod';
import {
    AID_CATEGORIES,
    APPAREL_CATEGORIES,
    APPAREL_LAYERS,
    BODY_PART_LIST,
    BodyPart,
    CUSTOM_DEFINITION_ID,
    DAMAGE_TYPES,
    ItemDefinition,
    WEAPON_CATEGORIES,
} from '@/features/item/types.ts';
import { RANGES } from '@/features/item/schemas/weapon.schemas.ts';

// Data of a custom weapon, apparel or aid (see CUSTOM_DEFINITION_ID). Same shape as the database
// items they mirror, without a database ID.

const DefinitionBase = {
    ID: z.literal(CUSTOM_DEFINITION_ID),
    TAGS: z.array(z.string()).default([]),
    WEIGHT: z.number().min(0),
    COST: z.number().int().min(0),
    RARITY: z.number().int().min(0).max(6),
};

const WeaponDefinitionSchema = z.object({
    ...DefinitionBase,
    TYPE: z.literal('weapon'),
    CATEGORY: z.enum(WEAPON_CATEGORIES),
    DAMAGE_RATING: z.number().int().min(0),
    DAMAGE_TYPES: z.array(z.enum(DAMAGE_TYPES)).min(1),
    FIRE_RATE: z.number().int().min(0).or(z.literal('-')),
    RANGE: z.enum(RANGES).or(z.literal('-')),
    AMMO_TYPE: z.string().min(1),
    EFFECTS: z.array(z.string()).default([]),
    QUALITIES: z.array(z.string()).default([]),
    AVAILABLE_MODS: z.array(z.string()).default([]),
    REROLL_HIT_LOCATION: z.boolean().optional(),
});

const ApparelDefinitionSchema = z.object({
    ...DefinitionBase,
    TYPE: z.literal('apparel'),
    CATEGORY: z.enum(APPAREL_CATEGORIES),
    PHYSICAL_RES: z.number().int().min(0),
    ENERGY_RES: z.number().int().min(0),
    RADIATION_RES: z.number().int().min(0),
    LOCATIONS_COVERED: z
        .array(z.custom<BodyPart>(value => BODY_PART_LIST.includes(value as BodyPart)))
        .default([]),
    LAYER: z.enum(APPAREL_LAYERS).optional(),
    EFFECTS: z.array(z.string()).default([]),
    AVAILABLE_MODS: z.array(z.string()).default([]),
});

const AidDefinitionSchema = z.object({
    ...DefinitionBase,
    TYPE: z.literal('aid'),
    CATEGORY: z.enum(AID_CATEGORIES),
    DURATION: z.enum(['durationInstant', 'durationShort', 'durationLasting']),
    HP_GAIN: z.number().int().min(0).nullable(),
    RADIOACTIVE: z.number().int().min(0).nullable(),
    ADDICTIVE: z.number().int().min(0).nullable(),
});

export const ItemDefinitionSchema: z.ZodType<ItemDefinition> = z.discriminatedUnion('TYPE', [
    WeaponDefinitionSchema,
    ApparelDefinitionSchema,
    AidDefinitionSchema,
]) as z.ZodType<ItemDefinition>;
