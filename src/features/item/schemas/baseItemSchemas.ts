import { z } from 'zod';
import { ITEM_CATEGORIES, ITEM_TYPES } from '@/features/item/types.ts';

export const BaseItemSchema = z.object({
    ID: z.string(),
    TYPE: z.enum(ITEM_TYPES),
    CATEGORY: z.enum(ITEM_CATEGORIES),
    TAGS: z.array(z.string()).default([]),

    WEIGHT: z.number().min(0).or(z.literal('-')),
    COST: z.number().int().min(0).or(z.literal('-')),
    RARITY: z.number().int().min(0).max(6).or(z.literal('-')),
});
