// The Overseer profile: the GM's own data on this device, apart from the character slots.
// Stored under PB3K_overseer; the last sheet read for each member under PB3K_overseer_sheets, so
// the roster shows something before the relays answer (or when they do not).

import { z } from 'zod';
import type { GroupLocal } from '@/features/party/groupSync.ts';

export const OVERSEER_KEY = 'PB3K_overseer';
export const OVERSEER_SHEETS_KEY = 'PB3K_overseer_sheets';
/** Sanity cap on the Overseer's own AP pool (the rules set no maximum). */
export const MAX_OVERSEER_AP = 99;

export type OverseerProfile = {
    /** True while the app shows the Overseer terminal instead of the character. */
    active: boolean;
    partyCode: string | null;
    /** The Overseer's member id in the group, generated once. */
    memberId: string;
    /** Local copy of the group PA, as a character keeps it (see useGroup). */
    groupPA: GroupLocal | null;
    overseerAP: number;
};

/** A member's sheet event as last read: still encrypted, with its relay time (seconds). */
export type CachedSheet = { content: string; createdAt: number };

const GroupLocalSchema = z.object({
    code: z.string(),
    myPA: z.number().int(),
    ap: z.object({ value: z.number().int().min(0), at: z.number().min(0) }).nullable(),
    pending: z.boolean(),
});

const ProfileSchema = z.object({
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

export const DEFAULT_OVERSEER: OverseerProfile = {
    active: false,
    partyCode: null,
    memberId: '',
    groupPA: null,
    overseerAP: 0,
};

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

export function loadOverseer(): OverseerProfile {
    const parsed = ProfileSchema.safeParse(readJson(OVERSEER_KEY));
    return parsed.success ? parsed.data : DEFAULT_OVERSEER;
}

export function saveOverseer(profile: OverseerProfile) {
    writeJson(OVERSEER_KEY, profile);
}

/** Cached sheets of the party `code` (sheets of another party are not returned). */
export function loadSheetCache(code: string): Record<string, CachedSheet> {
    const parsed = SheetCacheSchema.safeParse(readJson(OVERSEER_SHEETS_KEY));
    return parsed.success && parsed.data.code === code ? parsed.data.sheets : {};
}

export function saveSheetCache(code: string, sheets: Record<string, CachedSheet>) {
    writeJson(OVERSEER_SHEETS_KEY, { code, sheets });
}
