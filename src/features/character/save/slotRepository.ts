/**
 * Character slots in localStorage: the only module that reads or writes saved characters.
 *
 * Storage layout (unchanged since the Zustand persist days, so older cached builds still read it):
 *   PB3K_character_saves = { state: { activeSlot, slots: (character | null)[] }, version: 0 }
 * The characters are a plain list, up to MAX_SLOTS: `activeSlot` is the open one's position.
 * Since 2026-12-19 the list is written without empty entries; older data, with empty entries
 * (one per numbered slot), is compacted on load. Builds before then read only the first 10.
 * Item uids are never written. Unreadable data is copied to a PB3K_quarantine_* key, which the
 * user can export from Settings. It is also written back, after the characters, until the user
 * deletes its quarantine entry. Unreadable legacy keys are left in place. Limit: when the
 * whole PB3K_character_saves entry is unreadable and storage also refuses the quarantine copy
 * (storage full), the next save replaces it.
 */
import type { RawCharacter } from '@/features/character/model/types.ts';
import { createCharacter, parseSave } from '@/features/character/save/parseSave.ts';
import { toStoredSave } from '@/features/character/save/saveFormat.ts';

/** Hard cap on characters (a save is a few KB; localStorage holds about 5 MB). */
export const MAX_SLOTS = 50;
export const SAVES_KEY = 'PB3K_character_saves';
export const QUARANTINE_PREFIX = 'PB3K_quarantine_';
const APP_KEY_PREFIX = 'PB3K';

// Pre-2026 layout: one key per slot.
const LEGACY_SLOT_PREFIX = 'character_slot_';
const LEGACY_ACTIVE_KEY = 'character_active_slot';
const LEGACY_SLOTS = 10;

/** Data that could not be loaded, kept so the user can export it. */
export interface QuarantinedSave {
    key: string;
    /** Position it was stored at, or null when the whole storage entry was unreadable. */
    slot: number | null;
    quarantinedAt: string;
    reason: string;
    /** The original data, as stored. */
    raw: string;
}

const isValidSlot = (index: unknown): index is number =>
    typeof index === 'number' && Number.isInteger(index) && index >= 0;

function readItem(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null; // Storage unavailable (private mode, blocked site data).
    }
}

function storageKeys(): string[] {
    try {
        return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(
            (key): key is string => key !== null,
        );
    } catch {
        return [];
    }
}

export function listQuarantined(): QuarantinedSave[] {
    return storageKeys()
        .filter(key => key.startsWith(QUARANTINE_PREFIX))
        .sort()
        .flatMap(key => {
            try {
                const entry = JSON.parse(readItem(key) ?? '') as Omit<QuarantinedSave, 'key'>;
                return [{ ...entry, key }];
            } catch {
                return [];
            }
        });
}

/**
 * Original data of the stored characters this session could not load. saveSlots writes it back
 * after the characters, so it stays intact (for example for a newer build that can read it)
 * until the user deletes its quarantine entry.
 */
let unreadableSaves: unknown[] = [];

/**
 * Deletes a quarantine entry and stops writing its data back. Callers save the slots right after
 * (the store does), so the data also leaves the main entry and does not come back on restart.
 */
export function removeQuarantined(key: string) {
    const entry = listQuarantined().find(candidate => candidate.key === key);
    if (entry) {
        unreadableSaves = unreadableSaves.filter(data => JSON.stringify(data) !== entry.raw);
    }
    try {
        localStorage.removeItem(key);
    } catch (error) {
        console.error('Could not delete an unreadable save:', error);
    }
}

/** Keeps a copy of unreadable data. A failed write (storage full) must not stop the app. */
function quarantine(slot: number | null, raw: string, reason: string) {
    if (listQuarantined().some(entry => entry.raw === raw)) {
        return; // Already kept by an earlier start.
    }
    const quarantinedAt = new Date().toISOString();
    try {
        localStorage.setItem(
            `${QUARANTINE_PREFIX}${slot ?? 'all'}_${quarantinedAt}`,
            JSON.stringify({ slot, quarantinedAt, reason, raw }),
        );
    } catch (error) {
        console.error('Could not keep a copy of an unreadable save:', error);
    }
}

/**
 * Moves the pre-2026 one-key-per-slot layout into SAVES_KEY, unparsed. Returns the stored text
 * so loading works even when the write fails; the legacy keys are removed only after a write,
 * and a legacy slot that is not valid JSON keeps its key (its data cannot go into SAVES_KEY).
 */
function migrateLegacyKeys(): string | null {
    const current = readItem(SAVES_KEY);
    if (current !== null) {
        return current;
    }
    const legacyActive = readItem(LEGACY_ACTIVE_KEY);
    const slots: unknown[] = [];
    const unreadable = new Set<number>();
    let found = legacyActive !== null;
    for (let i = 0; i < LEGACY_SLOTS; i++) {
        const text = readItem(`${LEGACY_SLOT_PREFIX}${i}`);
        if (text === null) {
            slots.push(null);
            continue;
        }
        found = true;
        try {
            slots.push(JSON.parse(text));
        } catch {
            quarantine(i, text, 'The legacy slot is not valid JSON.');
            unreadable.add(i);
            slots.push(null);
        }
    }
    if (!found) {
        return null;
    }
    const parsedActive = Number.parseInt(legacyActive ?? '0', 10);
    const activeSlot = isValidSlot(parsedActive) ? parsedActive : 0;
    const text = JSON.stringify({ state: { activeSlot, slots }, version: 0 });
    try {
        localStorage.setItem(SAVES_KEY, text);
    } catch (error) {
        console.error('Could not move the legacy character slots:', error);
        return text;
    }
    localStorage.removeItem(LEGACY_ACTIVE_KEY);
    for (let i = 0; i < LEGACY_SLOTS; i++) {
        if (!unreadable.has(i)) {
            localStorage.removeItem(`${LEGACY_SLOT_PREFIX}${i}`);
        }
    }
    return text;
}

/**
 * Reads every stored character through parseSave into a list without empty entries (older data
 * had one per numbered slot). The open character is always in the list: when the stored one is
 * unreadable or missing, the first character opens, or a new one when there is none.
 */
export function loadSlots() {
    const text = migrateLegacyKeys();
    const slots: RawCharacter[] = [];
    let activeSlot = -1;
    unreadableSaves = [];

    if (text !== null) {
        let stored: { activeSlot?: unknown; slots?: unknown } | undefined;
        try {
            stored = (JSON.parse(text) as { state?: typeof stored })?.state;
        } catch {
            stored = undefined;
        }
        if (!stored || !Array.isArray(stored.slots)) {
            quarantine(null, text, 'The saved characters are not in a readable format.');
        } else {
            const storedActive = isValidSlot(stored.activeSlot) ? stored.activeSlot : 0;
            stored.slots.forEach((slot: unknown, index) => {
                if (slot === null || slot === undefined) {
                    return;
                }
                const result = parseSave(slot);
                if (result.ok) {
                    if (index === storedActive) {
                        activeSlot = slots.length;
                    }
                    slots.push(result.save);
                } else {
                    unreadableSaves.push(slot);
                    quarantine(index, JSON.stringify(slot), result.error);
                }
            });
        }
    }

    if (slots.length === 0) {
        slots.push(createCharacter());
    }
    return {
        activeSlot: activeSlot === -1 ? 0 : activeSlot,
        slots,
        quarantined: listQuarantined(),
    };
}

/**
 * Writes the characters, item uids stripped, then the unreadable data kept for its quarantine
 * entry. Throws when storage refuses the write.
 */
export function saveSlots(activeSlot: number, slots: readonly RawCharacter[]) {
    const stored = [...slots.map(toStoredSave), ...unreadableSaves];
    localStorage.setItem(
        SAVES_KEY,
        JSON.stringify({ state: { activeSlot, slots: stored }, version: 0 }),
    );
}

/**
 * Where `character` is in `slots`, which another tab may have changed: the same party member,
 * else the same saved data, else the same position (or the last one when the list got shorter).
 */
export function findCharacter(
    slots: readonly RawCharacter[],
    character: RawCharacter | undefined,
    position: number,
): number {
    if (character?.memberId) {
        const memberId = character.memberId;
        const index = slots.findIndex(slot => slot.memberId === memberId);
        if (index !== -1) {
            return index;
        }
    }
    if (character) {
        const stored = JSON.stringify(toStoredSave(character));
        const index = slots.findIndex(slot => JSON.stringify(toStoredSave(slot)) === stored);
        if (index !== -1) {
            return index;
        }
    }
    return Math.max(0, Math.min(position, slots.length - 1));
}

/** Where a new character goes: after the others. -1 when there are MAX_SLOTS characters. */
export function getNewSlot(slots: readonly RawCharacter[]): number {
    return slots.length < MAX_SLOTS ? slots.length : -1;
}

/** Removes every app key (characters, quarantine, settings, party queue). */
export function clearAll() {
    for (const key of storageKeys()) {
        if (key.startsWith(APP_KEY_PREFIX)) {
            localStorage.removeItem(key);
        }
    }
}
