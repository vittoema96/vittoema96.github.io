import { z } from 'zod';
import type { RawCharacter } from '@/features/character/model/types.ts';
import { SAVE_VERSION, RawCharacterSchema } from './saveFormat.ts';
import { isObject, readSaveVersion, runMigrations } from './migrations.ts';
import { normalize } from '@/features/character/save/normalize.ts';

/**
 * The load pipeline, for stored slots and imported files:
 * version check -> migrations (once, from the save's version) -> validation -> normalize.
 * Never heals: the HP policy runs only on updates.
 * Returns the character, or a readable reason why it cannot be loaded.
 */
export function parseSave(
    input: unknown,
): { ok: true; save: RawCharacter } | { ok: false; error: string } {
    if (!isObject(input)) {
        return { ok: false, error: 'The data is not a character.' };
    }
    const version = readSaveVersion(input);
    if (version > SAVE_VERSION) {
        return {
            ok: false,
            error: `This character was saved by a newer version of the app (format ${version}, this app reads up to ${SAVE_VERSION}).`,
        };
    }
    let migrated: unknown;
    try {
        migrated = runMigrations(input);
    } catch (error) {
        return { ok: false, error: `Migration failed: ${String(error)}` };
    }
    const parsed = RawCharacterSchema.safeParse(migrated);
    if (!parsed.success) {
        return { ok: false, error: z.prettifyError(parsed.error) };
    }
    try {
        return { ok: true, save: normalize(parsed.data) };
    } catch (error) {
        // One unusable save must not stop the app: the slot is quarantined instead.
        return { ok: false, error: `Normalization failed: ${String(error)}` };
    }
}

/** parseSave that throws an Error with the reason on failure. */
export function loadSave(input: unknown): RawCharacter {
    const result = parseSave(input);
    if (!result.ok) {
        throw new Error(result.error);
    }
    return result.save;
}

/** A new default character, at the current format version. */
export function createCharacter(): RawCharacter {
    return loadSave({ saveVersion: SAVE_VERSION });
}
