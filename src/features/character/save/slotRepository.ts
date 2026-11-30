/**
 * Character slots in localStorage: the only module that reads or writes saved characters.
 *
 * Storage layout (unchanged since the Zustand persist days, so older cached builds still read it):
 *   PB3K_character_saves = { state: { activeSlot, slots: (character | null)[] }, version: 0 }
 * Item uids are never written. Unreadable data is copied to a PB3K_quarantine_* key, which the
 * user can export from Settings. An unreadable slot is also written back in place until the user
 * reuses the slot or deletes its entry. Unreadable legacy keys are left in place. Limit: when the
 * whole PB3K_character_saves entry is unreadable and storage also refuses the quarantine copy
 * (storage full), the next save replaces it.
 */
import type { RawCharacter } from '@/features/character/model/types.ts';
import { createCharacter, parseSave } from '@/features/character/save/parseSave.ts';
import { toStoredSave } from '@/features/character/save/saveFormat.ts';

export const MAX_SLOTS = 10;
export const SAVES_KEY = 'PB3K_character_saves';
export const QUARANTINE_PREFIX = 'PB3K_quarantine_';
const APP_KEY_PREFIX = 'PB3K';

// Pre-2026 layout: one key per slot.
const LEGACY_SLOT_PREFIX = 'character_slot_';
const LEGACY_ACTIVE_KEY = 'character_active_slot';

/** Data that could not be loaded, kept so the user can export it. */
export interface QuarantinedSave {
    key: string;
    /** Slot it came from, or null when the whole storage entry was unreadable. */
    slot: number | null;
    quarantinedAt: string;
    reason: string;
    /** The original data, as stored. */
    raw: string;
}

const isValidSlot = (index: unknown): index is number =>
    typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < MAX_SLOTS;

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
 * Original data of the slots this session could not load, by slot index. saveSlots writes it
 * back in place of the empty slot, so the stored save stays intact (for example for a newer
 * build that can read it) until the user puts a character in that slot or deletes the entry.
 */
const unreadableSlots = new Map<number, unknown>();

/**
 * Deletes a quarantine entry and stops writing its slot back. Callers save the slots right after
 * (the store does), so the data also leaves the main entry and does not come back on restart.
 */
export function removeQuarantined(key: string) {
    const entry = listQuarantined().find(candidate => candidate.key === key);
    if (entry?.slot !== null && entry?.slot !== undefined) {
        unreadableSlots.delete(entry.slot);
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
    for (let i = 0; i < MAX_SLOTS; i++) {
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
    for (let i = 0; i < MAX_SLOTS; i++) {
        if (!unreadable.has(i)) {
            localStorage.removeItem(`${LEGACY_SLOT_PREFIX}${i}`);
        }
    }
    return text;
}

/**
 * Reads every slot through parseSave. The active slot always holds a character: when the stored
 * active slot is unreadable, the first free slot becomes active, so the unreadable one is kept.
 */
export function loadSlots() {
    const text = migrateLegacyKeys();
    const slots: (RawCharacter | null)[] = Array.from({ length: MAX_SLOTS }, () => null);
    let activeSlot = 0;
    unreadableSlots.clear();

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
            activeSlot = isValidSlot(stored.activeSlot) ? stored.activeSlot : 0;
            stored.slots.slice(0, MAX_SLOTS).forEach((slot: unknown, index) => {
                if (slot === null || slot === undefined) {
                    return;
                }
                const result = parseSave(slot);
                if (result.ok) {
                    slots[index] = result.save;
                } else {
                    unreadableSlots.set(index, slot);
                    quarantine(index, JSON.stringify(slot), result.error);
                }
            });
        }
    }

    if (unreadableSlots.has(activeSlot)) {
        const free = slots.findIndex((slot, index) => !slot && !unreadableSlots.has(index));
        activeSlot = free === -1 ? activeSlot : free;
        if (free === -1) {
            unreadableSlots.delete(activeSlot); // No free slot: the copy in quarantine remains.
        }
    }
    slots[activeSlot] ??= createCharacter();
    return { activeSlot, slots, quarantined: listQuarantined() };
}

/**
 * Writes every slot, without item uids. Empty slots that held unreadable data get that data
 * back. Throws when storage refuses the write.
 */
export function saveSlots(activeSlot: number, slots: (RawCharacter | null)[]) {
    const stored = slots.map((slot, index) => {
        if (slot) {
            unreadableSlots.delete(index); // The user put a character here: the slot is reused.
            return toStoredSave(slot);
        }
        return unreadableSlots.get(index) ?? null;
    });
    localStorage.setItem(
        SAVES_KEY,
        JSON.stringify({ state: { activeSlot, slots: stored }, version: 0 }),
    );
}

/** Removes every app key (characters, quarantine, settings, party queue). */
export function clearAll() {
    for (const key of storageKeys()) {
        if (key.startsWith(APP_KEY_PREFIX)) {
            localStorage.removeItem(key);
        }
    }
}
