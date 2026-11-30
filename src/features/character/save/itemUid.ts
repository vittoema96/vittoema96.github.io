/**
 * Item uids: session handles that tell one saved stack from another. Assigned in memory (on load,
 * import, and when a stack is created or split), never written to storage or export files.
 */

/** Creates a new item uid: 12 random hex characters, unique enough within one save. */
export function newItemUid(): string {
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), byte =>
        byte.toString(16).padStart(2, '0'),
    ).join('');
}

/** Prefix of the uids of virtual attacks in the derived inventory. No saved item has it. */
export const VIRTUAL_UID_PREFIX = 'virtual:';

/** A copy of the entry without its uid (for new stacks and for anything written to storage). */
export function withoutUid<T extends { uid?: string | undefined }>(entry: T): Omit<T, 'uid'> {
    const copy: Partial<Pick<T, 'uid'>> & Omit<T, 'uid'> = { ...entry };
    delete copy.uid;
    return copy;
}

/**
 * Gives a uid to every entry without one, and a new one to repeated uids (the first keeps it).
 * normalize() calls it on every load and update, so every saved stack has a unique uid.
 */
export function assignUids<T extends { uid?: string | undefined }>(entries: T[]): T[] {
    const seen = new Set<string>();
    return entries.map(entry => {
        let uid = entry.uid;
        if (!uid || seen.has(uid)) {
            do {
                uid = newItemUid();
            } while (seen.has(uid));
        }
        seen.add(uid);
        // uid first, as the schema orders it: the item shape stays the same across updates.
        return { uid, ...withoutUid(entry) } as T;
    });
}
