// The Overseer (GM) slots: the GM's own data on this device, apart from the character slots.
// Stored under PB3K_overseer_slots (which slot is open included, so a restart returns to it); the
// last sheet read for each member under PB3K_overseer_sheets, so the roster shows something
// before the relays answer (or when they do not).

import { z } from 'zod';
import type { GroupLocal } from '@/features/party/groupSync.ts';

/** The pre-slots single profile, moved into slot 0 on the first load. */
export const OVERSEER_KEY = 'PB3K_overseer';
export const GM_SLOTS_KEY = 'PB3K_overseer_slots';
export const OVERSEER_SHEETS_KEY = 'PB3K_overseer_sheets';
/**
 * Hard cap on GM slots. They are a plain list: since 2026-12-19 it is written without empty
 * entries, and older data (three numbered slots, some empty) is compacted on load.
 */
export const MAX_GM_SLOTS = 20;
/** Sanity cap on the Overseer's own AP pool (the rules set no maximum). */
export const MAX_OVERSEER_AP = 99;

/** One GM context: a party membership and the Overseer's own AP. */
export type GmSlot = {
    partyCode: string | null;
    /** The Overseer's member id in the group, generated once. */
    memberId: string;
    /** Local copy of the group PA, as a character keeps it (see useGroup). */
    groupPA: GroupLocal | null;
    overseerAP: number;
};

export type GmStorage = {
    /** Index of the open GM slot, or null while a character is open. */
    activeGm: number | null;
    slots: GmSlot[];
};

/** A member's sheet event as last read: still encrypted, with its relay time (seconds). */
export type CachedSheet = { content: string; createdAt: number };

const GroupLocalSchema = z.object({
    code: z.string(),
    myPA: z.number().int(),
    ap: z.object({ value: z.number().int().min(0), at: z.number().min(0) }).nullable(),
    pending: z.boolean(),
});

const GmSlotSchema = z
    .object({
        partyCode: z.string().nullable().catch(null),
        memberId: z.string().catch(''),
        groupPA: GroupLocalSchema.nullable().catch(null),
        overseerAP: z.number().int().min(0).max(MAX_OVERSEER_AP).catch(0),
    })
    .nullable()
    .catch(null);

const GmStorageSchema = z.object({
    activeGm: z.number().int().min(0).nullable().catch(null),
    slots: z.array(GmSlotSchema).catch([]),
});

/** The shape of the pre-slots profile, which had an `active` flag instead of a list. */
const LegacyProfileSchema = z.object({
    active: z.boolean().catch(false),
    partyCode: z.string().nullable().catch(null),
    memberId: z.string().catch(''),
    groupPA: GroupLocalSchema.nullable().catch(null),
    overseerAP: z.number().int().min(0).max(MAX_OVERSEER_AP).catch(0),
});

const SheetCacheSchema = z.object({
    code: z.string(),
    sheets: z.record(z.string(), z.object({ content: z.string(), createdAt: z.number() })),
});

/** Shared, never mutated: the stand-in for a slot that is not open. */
export const EMPTY_GM_SLOT: GmSlot = {
    partyCode: null,
    memberId: '',
    groupPA: null,
    overseerAP: 0,
};

const emptyStorage = (): GmStorage => ({ activeGm: null, slots: [] });

function readJson(key: string): unknown {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? null : JSON.parse(raw);
    } catch {
        return null;
    }
}

function writeJson(key: string, value: unknown) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.error(`Could not write ${key}:`, error);
    }
}

/** The slots without empty entries, within the cap; `activeGm` follows its slot (or is null). */
function fitStorage(data: { activeGm: number | null; slots: (GmSlot | null)[] }): GmStorage {
    const open = data.activeGm === null ? null : (data.slots[data.activeGm] ?? null);
    const slots = data.slots.filter((slot): slot is GmSlot => slot !== null).slice(0, MAX_GM_SLOTS);
    const activeGm = open ? slots.indexOf(open) : -1;
    return { activeGm: activeGm === -1 ? null : activeGm, slots };
}

/** Where a new GM slot goes: after the others. -1 when there are MAX_GM_SLOTS. */
export function getNewGmSlot(slots: readonly GmSlot[]): number {
    return slots.length < MAX_GM_SLOTS ? slots.length : -1;
}

export function loadGmStorage(): GmStorage {
    const stored = readJson(GM_SLOTS_KEY);
    if (stored !== null) {
        const parsed = GmStorageSchema.safeParse(stored);
        return parsed.success ? fitStorage(parsed.data) : emptyStorage();
    }

    // First start with slots: the single profile of earlier builds becomes slot 0.
    const legacy = readJson(OVERSEER_KEY);
    const storage = emptyStorage();
    if (legacy !== null) {
        const profile = LegacyProfileSchema.safeParse(legacy);
        if (profile.success && (profile.data.memberId || profile.data.partyCode)) {
            const { active, ...slot } = profile.data;
            storage.slots[0] = slot;
            storage.activeGm = active ? 0 : null;
        }
        try {
            localStorage.removeItem(OVERSEER_KEY);
        } catch {
            // Unreadable storage: the legacy key stays, and the migration runs again next start.
        }
    }
    saveGmStorage(storage);
    return storage;
}

export function saveGmStorage(storage: GmStorage) {
    writeJson(GM_SLOTS_KEY, fitStorage(storage));
}

/** Cached sheets of the party `code` (sheets of another party are not returned). */
export function loadSheetCache(code: string): Record<string, CachedSheet> {
    const parsed = SheetCacheSchema.safeParse(readJson(OVERSEER_SHEETS_KEY));
    return parsed.success && parsed.data.code === code ? parsed.data.sheets : {};
}

export function saveSheetCache(code: string, sheets: Record<string, CachedSheet>) {
    writeJson(OVERSEER_SHEETS_KEY, { code, sheets });
}
