import type { RawCharacter } from '@/features/character/model/types.ts';
import { loadSave } from './parseSave.ts';
import { toStoredSave } from './saveFormat.ts';
import { isObject } from './migrations.ts';

/** Party identity belongs to the original character: an imported copy starts outside any group. */
const GROUP_IDENTITY_KEYS = ['partyCode', 'memberId', 'groupPA'] as const;

/** Fields of which a character file has at least one (every export has all of them). */
const CHARACTER_KEYS = ['saveVersion', 'name', 'level', 'origin', 'special', 'skills', 'items'];

/** The JSON backup of one character, and a file name for it. */
export function toExportFile(save: RawCharacter, date = new Date()) {
    const day = date.toISOString().split('T')[0];
    return {
        fileName: `character_${save.name || 'unnamed'}_${day}.json`,
        json: JSON.stringify(toStoredSave(save), null, 2),
    };
}

/**
 * Reads a backup file (any version up to the current one). Throws an Error with a readable
 * message when the file cannot be used.
 */
export function fromImportFile(text: string): RawCharacter {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error('The file is not valid JSON.');
    }
    // Validation fills every missing field with a default, so an unrelated JSON object (such as
    // a whole storage entry) would become a blank character: require at least one character field.
    if (!isObject(data) || !CHARACTER_KEYS.some(key => key in data)) {
        throw new Error('The file does not contain a character.');
    }
    const standalone = { ...data };
    for (const key of GROUP_IDENTITY_KEYS) {
        delete standalone[key];
    }
    return loadSave(standalone);
}
