/**
 * The stored character format: version and validation schema.
 *
 * The schema only validates and fills defaults. Inventory rules (stacking, equipment, grants)
 * and the HP policy live in state/normalize.ts, never here.
 */
import { z } from 'zod';
import { COMPANION_IDS } from '@/features/character/model/types.ts';
import { LEFT, RIGHT } from '@/features/item/types.ts';
import { ORIGIN_IDS } from '@/features/character/origins/types.ts';
import { ITEM_CATEGORIES, ITEM_TYPES } from '@/features/item/types.ts';
import { SPECIAL, SpecialType } from '@/features/character/model/special.ts';
import { COMPANION_SKILLS, CompanionSkillType } from '@/features/character/model/companion.ts';
import { SKILLS, SkillType } from '@/features/character/model/skills.ts';
import { IMPLANT_IDS } from '@/features/character/model/implants.ts';
import { INJURY_LOCATIONS } from '@/features/character/model/injuries.ts';
import { traits, perks } from '@/data/index.ts';
import { COMPANION_SPECIAL, CompanionSpecialType } from '@/features/character/model/companion.ts';
import { CompanionData } from '@/features/character/model/companion.ts';
import type { RawCharacter } from '@/features/character/model/types.ts';
import { withoutUid } from '@/features/character/save/itemUid.ts';
import { ItemDefinitionSchema } from '@/features/item/schemas/definition.schemas.ts';

/** Strips the session-only item uids. Use it for everything written to storage or files. */
export function toStoredSave(save: RawCharacter): RawCharacter {
    return {
        ...save,
        items: save.items.map(withoutUid),
        customItems: save.customItems.map(withoutUid),
    };
}

/**
 * Version of the stored format. Bump it together with a new step in save/migrations.ts.
 *
 * History: 2 is the first versioned format (2026-11-28). Saves without a version, or with the
 * retired `saveVersion: 0 | 1` marker of 2026-10-15, are "pre-version" saves.
 * 3 (2026-12-04): item and mod IDs renamed to match their English names.
 * 4 (2026-12-07): backpacks became apparel. 5 (2026-12-10): per-manual weapon IDs split.
 * 6 (2026-12-15): IDs renamed or removed in the data without a migration caught up.
 * 7 (2026-12-21): saved dogs keep their assigned points after the MIND baseline fix.
 * 8 (2026-12-21): Mr Handy's arm injuries per arm (an injury on all the arms moves to arm 1).
 * 9 (2026-12-22): built-in weapons and body parts of the other robots.
 * 10 (2026-12-23): the Gatling Plasma's Comfort Grip removed.
 */
export const SAVE_VERSION = 10;

// Fills all missing special with value 4. Validates 4 <= SPECIAL <= 12
const SpecialMapSchema = z.object(
    SPECIAL.reduce(
        (map, key) => {
            map[key] = z.number().int().min(4).max(12).default(4);
            return map;
        },
        {} as Record<SpecialType, z.ZodDefault<z.ZodNumber>>,
    ),
);

// Fills all missing skills with value 0. Validates 0 <= skill <= 6
const SkillMapSchema = z.object(
    SKILLS.reduce(
        (map, key) => {
            map[key] = z.number().int().min(0).max(6).default(0);
            return map;
        },
        {} as Record<SkillType, z.ZodDefault<z.ZodNumber>>,
    ),
);

// Uids are session handles and are not written (toStoredSave), but an in-memory character keeps
// them through validation on every update.
const UidSchema = z.string().min(1).max(64);

export const CharacterItemSchema = z.object({
    uid: UidSchema.optional(),
    id: z.string(),
    customName: z.string().optional(),
    quantity: z.number().default(1),
    equipped: z.boolean().default(false),
    mods: z.array(z.string()).default([]),
    side: z.enum([LEFT, RIGHT]).optional(),
    grantedBy: z.string().optional(),
    definition: ItemDefinitionSchema.optional(),
    armorDamage: z.number().int().min(0).optional(),
    armorBroken: z.boolean().optional(),
});

export const CustomItemSchema = z.object({
    uid: UidSchema.optional(),
    customName: z.string(),
    quantity: z.number().int().min(1),
    ID: z.undefined().optional(),
    COST: z.number().int().min(0),
    WEIGHT: z.number().min(0),
    RARITY: z.number().int().min(0).max(6),
    TYPE: z.enum(ITEM_TYPES),
    CATEGORY: z.enum(ITEM_CATEGORIES),
    description: z.string().optional(),
});

// Validates exchange rates filling defaults
const ExchangeRatesSchema = z.object({
    ncrDollars: z.number().min(0.001).default(2.5),
    // Rates may be decimal (e.g. 4.5 Legion Denarius per cap); only currency amounts are integers
    legionDenarius: z.number().min(0.001).default(4),
    prewarMoney: z.number().min(0.001).default(10),
});

// Validates companion data TODO to review
const CompanionDataSchema = z.object({
    type: z.enum(COMPANION_IDS),
    name: z.string().optional(),
    // TODO when implementing non body/mind companions review this bit
    special: z.object(
        COMPANION_SPECIAL.reduce(
            (map, key) => {
                // Companion baselines can be below the player minimum (Dogmeat has MIND 1).
                map[key] = z.number().int().min(1).max(10);
                return map;
            },
            {} as Record<CompanionSpecialType, z.ZodNumber>,
        ),
    ),
    skills: z.object(
        COMPANION_SKILLS.reduce(
            (map, key) => {
                map[key] = z.number().int().min(0).max(6);
                return map;
            },
            {} as Record<CompanionSkillType, z.ZodNumber>,
        ),
    ),
    // Current HP
    currentHp: z.number().min(0),
    perks: z.array(z.string()).default([]),
    items: z.array(CharacterItemSchema).default([]),
});

export const CompanionsMapSchema = z.record(
    z.string().refine(key => (COMPANION_IDS as readonly string[]).includes(key), {
        message: 'Invalid companion ID',
    }),
    CompanionDataSchema,
) as z.ZodType<Partial<Record<(typeof COMPANION_IDS)[number], CompanionData>>>;

export const RawCharacterSchema = z.object({
    saveVersion: z.literal(SAVE_VERSION),

    name: z.string().optional(),
    level: z.number().int().min(1).default(1),
    origin: z.enum(ORIGIN_IDS).optional(),
    background: z.string().optional(),

    caps: z.number().int().default(0),
    ncrDollars: z.number().int().default(0),
    legionDenarius: z.number().int().default(0),
    prewarMoney: z.number().int().default(0),

    exchangeRates: ExchangeRatesSchema.default(() => ExchangeRatesSchema.parse({})),

    special: SpecialMapSchema.default(() => SpecialMapSchema.parse({})),
    skills: SkillMapSchema.default(() => SkillMapSchema.parse({})),
    specialties: z.array(z.enum(SKILLS)).default([] as SkillType[]),
    traits: z.array(z.enum(Object.values(traits).map(t => t.ID))).default([]),
    perks: z.array(z.enum(Object.values(perks).map(p => p.ID))).default([]),
    unlockedRarePerks: z.array(z.enum(Object.values(perks).map(p => p.ID))).default([]),
    implants: z
        .array(z.enum(IMPLANT_IDS))
        .default([])
        .transform(ids => [...new Set(ids)]),
    activeEffects: z
        .array(z.string().max(64))
        .default([])
        .transform(effects => [...new Set(effects)]),

    // TODO: enforce non-negative resource values after the legacy migration window.
    currentHp: z.number().optional(),
    currentLuck: z.number().optional(),
    rads: z.number().default(0),
    maxHpBonus: z.number().int().default(0),
    injuries: z
        .array(
            z.object({ location: z.enum(INJURY_LOCATIONS), treated: z.boolean().default(false) }),
        )
        .default([])
        // One injury per location: a repeated location keeps its first entry.
        .transform(injuries =>
            injuries.filter(
                (injury, i) => injuries.findIndex(o => o.location === injury.location) === i,
            ),
        ),

    items: z.array(CharacterItemSchema).default([]),
    customItems: z.array(CustomItemSchema).default([]),

    // A set: older versions could add the same code more than once.
    mapCodes: z
        .array(z.string())
        .default([])
        .transform(codes => [...new Set(codes)]),

    // Ids of the item transfers already received from party members (newest last, bounded), so
    // a transfer still on the relays is never added twice.
    receivedTransfers: z.array(z.string().max(64)).default([]),

    activeCompanionId: z.enum(COMPANION_IDS).optional(),
    companions: CompanionsMapSchema.default({}),

    // Party (group) this character is connected to. null/missing = not in a group.
    partyCode: z.string().max(32).nullable().optional(),
    // Group AP kept on this character while not connected to a party (0..99).
    localGroupAP: z.number().int().min(0).max(99).default(0),

    // Stable id of this character inside a group (members are listed by this id).
    memberId: z
        .string()
        .regex(/^[a-z0-9]{1,32}$/)
        .optional(),

    // This character's group state (the group PA it last set; `pending` until relays confirm).
    groupPA: z
        .object({
            code: z.string().max(32),
            myPA: z.number().int().min(-999).max(999),
            // Missing in saves from before shared group PA: the group then shows the old sum.
            ap: z
                .object({ value: z.number().int().min(0).max(99), at: z.number().min(0) })
                .nullable()
                .optional(),
            pending: z.boolean(),
        })
        .nullable()
        .optional()
        // Saves from earlier spike versions have another shape: drop it instead of failing the load.
        .catch(null),
});
