// The Overseer's combat library: NPC presets and the enemy arsenal, shared by every GM slot of
// the device (a Raider made once serves every campaign). Stored under PB3K_overseer_library.

import { z } from 'zod';
import { SKILLS, type SkillType } from '@/features/character/model/skills.ts';
import { DAMAGE_TYPES, WEAPON_CATEGORIES } from '@/features/item/types.ts';
import {
    createNpcPreset,
    MAX_DR_ZONES,
    NPC_ANATOMIES,
    NPC_GRADES,
    NPC_KINDS,
    type ArsenalEntry,
    type NpcPreset,
} from '@/features/overseer/npc.ts';

export const COMBAT_LIBRARY_KEY = 'PB3K_overseer_library';
export const MAX_PRESETS = 100;
export const MAX_ARSENAL = 100;

export type CombatLibrary = {
    presets: NpcPreset[];
    arsenal: ArsenalEntry[];
    /** Preset the last NPC roll used, offered first by the next one ('' = none). */
    lastPresetId: string;
};

const stat = (min: number, max: number, fallback: number) =>
    z.number().int().min(min).max(max).catch(fallback);

const DEFAULTS = createNpcPreset('');

/** Each item parsed alone: one broken entry is dropped, the rest of the list stays. */
const listOf = <T>(schema: z.ZodType<T>) =>
    z
        .array(z.unknown())
        .catch([])
        .transform(items =>
            items.flatMap(item => {
                const parsed = schema.safeParse(item);
                return parsed.success ? [parsed.data] : [];
            }),
        );

const DrSchema = z.object({
    physical: stat(0, 99, 0),
    energy: stat(0, 99, 0),
    radiation: stat(0, 99, 0),
    poison: stat(0, 99, 0),
});

const PresetSchema = z
    .object({
        id: z.string().min(1),
        name: z.string().catch(''),
        kind: z.enum(NPC_KINDS).catch('creature'),
        grade: z.enum(NPC_GRADES).catch('normal'),
        level: stat(0, 99, 1),
        body: stat(0, 20, DEFAULTS.body),
        mind: stat(0, 20, DEFAULTS.mind),
        melee: stat(0, 9, DEFAULTS.melee),
        guns: stat(0, 9, 0).nullable().catch(null),
        other: stat(0, 9, DEFAULTS.other),
        special: z
            .object({
                strength: stat(0, 20, 5),
                perception: stat(0, 20, 5),
                endurance: stat(0, 20, 5),
                charisma: stat(0, 20, 5),
                intelligence: stat(0, 20, 5),
                agility: stat(0, 20, 5),
                luck: stat(0, 20, 5),
            })
            .catch(DEFAULTS.special),
        skills: z.record(z.string(), z.number().int().min(0).max(9)).catch({}),
        tags: z.array(z.string()).catch([]),
        hp: z.number().int().min(0).max(9999).nullable().catch(null),
        initiative: z.number().int().min(0).max(99).nullable().catch(null),
        defense: z.number().int().min(0).max(9).nullable().catch(null),
        dr: DrSchema.catch(DEFAULTS.dr),
        anatomy: z.enum(NPC_ANATOMIES).catch('humanoid'),
        // Presets saved before zones have none: their DR is the whole body's
        drZones: listOf(
            z.object({ locations: z.array(z.string()).catch([]), dr: DrSchema.catch(DEFAULTS.dr) }),
        ).transform(zones => zones.slice(0, MAX_DR_ZONES)),
        notes: z.string().catch(''),
    })
    .transform((preset): NpcPreset => {
        const isSkill = (id: string): id is SkillType => (SKILLS as readonly string[]).includes(id);
        const skills: Partial<Record<SkillType, number>> = {};
        for (const [id, value] of Object.entries(preset.skills)) {
            if (isSkill(id)) {
                skills[id] = value;
            }
        }
        return { ...preset, skills, tags: preset.tags.filter(isSkill) };
    });

const CustomWeaponSchema = z.object({
    name: z.string().catch(''),
    category: z.enum(WEAPON_CATEGORIES).catch('meleeWeapons'),
    damage: stat(0, 30, 2),
    damageType: z.enum(DAMAGE_TYPES).catch('physical'),
    fireRate: stat(0, 10, 0),
    effects: z.array(z.string()).catch([]),
});

const ArsenalEntrySchema = z.union([
    z.object({
        key: z.string().min(1),
        weaponId: z.string().min(1),
        mods: z.array(z.string()).catch([]),
    }),
    z.object({ key: z.string().min(1), custom: CustomWeaponSchema }),
]);

const LibrarySchema = z.object({
    presets: listOf(PresetSchema),
    arsenal: listOf(ArsenalEntrySchema),
    lastPresetId: z.string().catch(''),
});

export const emptyLibrary = (): CombatLibrary => ({ presets: [], arsenal: [], lastPresetId: '' });

/** Parses stored data; anything unreadable becomes an empty library. */
export function parseCombatLibrary(data: unknown): CombatLibrary {
    const parsed = LibrarySchema.safeParse(data ?? {});
    if (!parsed.success) {
        return emptyLibrary();
    }
    return {
        presets: parsed.data.presets.slice(0, MAX_PRESETS),
        arsenal: parsed.data.arsenal.slice(0, MAX_ARSENAL),
        lastPresetId: parsed.data.lastPresetId,
    };
}

export function loadCombatLibrary(): CombatLibrary {
    try {
        const raw = localStorage.getItem(COMBAT_LIBRARY_KEY);
        return parseCombatLibrary(raw === null ? null : JSON.parse(raw));
    } catch {
        return emptyLibrary();
    }
}

export function saveCombatLibrary(library: CombatLibrary) {
    try {
        localStorage.setItem(COMBAT_LIBRARY_KEY, JSON.stringify(library));
    } catch (error) {
        console.error(`Could not write ${COMBAT_LIBRARY_KEY}:`, error);
    }
}
