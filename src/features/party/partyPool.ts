// Party helpers shared by the group code: codes, PA limits and the local PA counter.

export type PartyPool = {
    groupAP: number;
    overseerAP: number;
};

export type PartyPoolKey = keyof PartyPool;

export const INITIAL_PARTY_POOL: PartyPool = { groupAP: 0, overseerAP: 0 };

export const MAX_PARTY_AP = 6;
/** Sanity cap on the pool maximum raised by members' feats (Inspirational), read from the relays. */
export const MAX_PARTY_AP_BONUS = 6;
// Only a sanity cap on data read from the relays: character names have no limit of their own.
export const MAX_PLAYER_NAME_LENGTH = 64;
export const MAX_PLAYER_LEVEL = 99;
export const MAX_ORIGIN_LENGTH = 40;
/**
 * Origin the Overseer publishes in its member entry. Players show it in the roster, but it is not
 * a character: it receives no items and shares no sheet.
 */
export const OVERSEER_ORIGIN = 'overseer';

// Codes are 12 characters from a 31-symbol alphabet (~59 bits), grouped as xxxx-xxxx-xxxx.
// Random codes this long make accidental collisions between parties practically impossible.
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE_LENGTH = 12;

/** Strips separators and case, then re-groups as xxxx-xxxx-xxxx. */
export function formatPartyCode(raw: string): string {
    const compact = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    return compact.match(/.{1,4}/g)?.join('-') ?? '';
}

export function isValidPartyCode(raw: string): boolean {
    const compact = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    return compact.length === CODE_LENGTH && [...compact].every(c => CODE_ALPHABET.includes(c));
}

/** The code as typed, formatted (`abcd-efgh-ijkl`), or null when it is not a valid party code. */
export function parsePartyCode(raw: string): string | null {
    return isValidPartyCode(raw) ? formatPartyCode(raw) : null;
}

/** Generates a fresh random party code using the Web Crypto API (rejection sampling avoids modulo bias). */
export function generatePartyCode(
    random: (n: number) => Uint8Array = n => crypto.getRandomValues(new Uint8Array(n)),
): string {
    const limit = Math.floor(256 / CODE_ALPHABET.length) * CODE_ALPHABET.length;
    let out = '';
    while (out.length < CODE_LENGTH) {
        for (const byte of random(CODE_LENGTH)) {
            if (byte < limit && out.length < CODE_LENGTH) {
                out += CODE_ALPHABET[byte % CODE_ALPHABET.length];
            }
        }
    }
    return formatPartyCode(out);
}

/** Applies a delta to one pool counter, keeping it within 0..max. */
export function adjustPool(
    pool: PartyPool,
    key: PartyPoolKey,
    delta: number,
    max: number = MAX_PARTY_AP,
): PartyPool {
    const next = Math.max(0, Math.min(max, pool[key] + delta));
    return next === pool[key] ? pool : { ...pool, [key]: next };
}
