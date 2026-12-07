// Sheet snapshots: each member publishes its whole save, so the Overseer can read the sheet while
// the player is offline (relays keep the latest replaceable event). Pure logic, no network.
//
// Content: { v, iv, data }, where data is the save (as stored, without uids) gzipped and
// encrypted with AES-GCM under a key derived from the party code. The relays are public: without
// the code nobody can read a sheet.

import type { RawCharacter } from '@/features/character/model/types.ts';
import { toStoredSave } from '@/features/character/save/saveFormat.ts';
import { loadSave } from '@/features/character/save/parseSave.ts';
import { formatPartyCode } from '@/features/party/partyPool.ts';

export const SHEET_TAG = 'pb3k-sheet';
/** Longest content published: relays refuse large events (64 KiB is a common limit). */
export const MAX_SHEET_CONTENT_LENGTH = 60_000;

/** A sheet read from the relays: the save and when the player published it (corrected ms). */
export type SheetSnapshot = { save: RawCharacter; updatedAt: number };

export function sheetDTag(memberId: string): string {
    return `${SHEET_TAG}:${memberId}`;
}

/** Member id from a sheet event's `d` tag, or null. */
export function sheetMemberId(dTag: string | undefined): string | null {
    return dTag?.startsWith(`${SHEET_TAG}:`) ? dTag.slice(SHEET_TAG.length + 1) || null : null;
}

/** AES-GCM key for the sheets of a party, derived from its code (different from the signing key). */
export async function deriveSheetKey(code: string): Promise<CryptoKey> {
    const seed = new TextEncoder().encode(`pb3k-sheet-v1:${formatPartyCode(code)}`);
    const raw = await crypto.subtle.digest('SHA-256', seed);
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function transform(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
    const piped = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(piped).arrayBuffer());
}

function toBase64(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
}

function fromBase64(text: string): Uint8Array {
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

/** Event content for a save. */
export async function encodeSheet(
    save: RawCharacter,
    key: CryptoKey,
    updatedAt: number,
): Promise<string> {
    const plain = new TextEncoder().encode(JSON.stringify({ updatedAt, save: toStoredSave(save) }));
    const packed = await transform(plain, new CompressionStream('gzip'));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        packed as BufferSource,
    );
    return JSON.stringify({ v: 1, iv: toBase64(iv), data: toBase64(new Uint8Array(sealed)) });
}

/**
 * The sheet in an event's content, loaded like an imported save (migrations, validation), or null
 * when anything is wrong: another key, damaged data, a save this app cannot read.
 */
export async function decodeSheet(content: string, key: CryptoKey): Promise<SheetSnapshot | null> {
    try {
        const outer = JSON.parse(content) as Record<string, unknown>;
        if (
            outer['v'] !== 1 ||
            typeof outer['iv'] !== 'string' ||
            typeof outer['data'] !== 'string'
        ) {
            return null;
        }
        const iv = fromBase64(outer['iv']);
        const opened = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv as BufferSource },
            key,
            fromBase64(outer['data']) as BufferSource,
        );
        const plain = await transform(new Uint8Array(opened), new DecompressionStream('gzip'));
        const inner = JSON.parse(new TextDecoder().decode(plain)) as Record<string, unknown>;
        const updatedAt = inner['updatedAt'];
        if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) {
            return null;
        }
        return { save: loadSave(inner['save']), updatedAt };
    } catch {
        return null;
    }
}
