import { APPAREL_CATEGORIES, ApparelCategory, ApparelLayer } from '@/features/item/types.ts';
import { GenericBodyPart } from '@/features/item/types.ts';
import { BaseItem } from '@/features/item/types.ts';
import { z } from 'zod';
import { BaseItemSchema } from '@/features/item/schemas/baseItemSchemas.ts';

export interface ApparelItem extends BaseItem {
    TYPE: 'apparel';
    CATEGORY: ApparelCategory;

    PHYSICAL_RES: number;
    ENERGY_RES: number;
    RADIATION_RES: number;
    LOCATIONS_COVERED: (GenericBodyPart | 'arm' | 'arms' | 'leg' | 'legs')[]; // JSON array
    /** Layer chosen for a custom piece; database items take the layer of their category. */
    LAYER?: ApparelLayer | undefined;

    EFFECTS: string[];
    AVAILABLE_MODS: string[]; // JSON array
    CARRY_WEIGHT_BONUS?: number | undefined;
    /** Added to max carry weight as this value times the wearer's STR. */
    CARRY_WEIGHT_STRENGTH_BONUS?: number | undefined;
    /** Health points of a Power Armor piece (0 for every other apparel). */
    HP?: number | undefined;
    /** Power Armor model (`t45`, `x01`…), or `frame` for the frame the pieces are mounted on. */
    ARMOR_SET?: string | undefined;
}

export const ApparelSchema: z.ZodType<ApparelItem> = BaseItemSchema.extend({
    // Narrow down already defined attributes
    ID: z.string().regex(/^(apparel|armor|robotPart)/),
    TYPE: z.literal('apparel'),
    CATEGORY: z.enum(APPAREL_CATEGORIES),

    // Apparel specific attributes
    PHYSICAL_RES: z.number().int().min(0).or(z.literal(Infinity)),
    ENERGY_RES: z.number().int().min(0).or(z.literal(Infinity)),
    RADIATION_RES: z.number().int().min(0).or(z.literal(Infinity)),

    // TODO change this as it sucks (strings are not checked against the allowed locations)
    LOCATIONS_COVERED: z
        .array(
            z.custom<ApparelItem['LOCATIONS_COVERED'][number]>(value => typeof value === 'string'),
        )
        .default([]),

    EFFECTS: z.array(z.string()).default([]),
    //QUALITIES: z.array(z.string()).default([]),
    AVAILABLE_MODS: z.array(z.string()).default([]),
    CARRY_WEIGHT_BONUS: z.number().default(0),
    CARRY_WEIGHT_STRENGTH_BONUS: z.number().default(0),
    HP: z.number().int().min(0).default(0),
    ARMOR_SET: z.string().optional(),
});
