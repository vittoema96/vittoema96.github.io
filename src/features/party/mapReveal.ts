// Map reveals: the Overseer unlocks a map marker for some players (pure logic, no network).
//
// Same model as item transfers (itemTransfer.ts): ONE replaceable event per reveal and player,
// tagged with the recipient's member id. The player adds the code to `mapCodes` once (the reveal
// id is kept in `receivedTransfers`, so a marker the player deleted does not come back), then
// replaces the event with a "claimed" version.

import { z } from 'zod';
import type { RawCharacter } from '@/features/character/model/types.ts';
import { MAX_RECEIVED_TRANSFERS } from '@/features/character/save/inventoryOps.ts';
import { TRANSFER_TTL_S } from '@/features/party/itemTransfer.ts';

export const MAP_REVEAL_TAG = 'pb3k-map';
/** Reveals expire on the relays after this long, like item offers. */
export const MAP_REVEAL_TTL_S = TRANSFER_TTL_S;

export type MapRevealPayload = {
    /** Reveal id: one event, applied at most once. */
    id: string;
    /** Recipient's member id. */
    to: string;
    /** Marker code, as typed in the map unlock form. */
    code: string;
    sentAt: number;
};

export function mapRevealDTag(revealId: string): string {
    return `${MAP_REVEAL_TAG}:${revealId}`;
}

/** Tag value relays filter on, so a member reads only the reveals addressed to it. */
export function mapRevealRecipientTag(memberId: string): string {
    return `${MAP_REVEAL_TAG}-to:${memberId}`;
}

export function serializeMapReveal(payload: MapRevealPayload): string {
    return JSON.stringify({ v: 1, ...payload });
}

const PayloadSchema = z.object({
    id: z.string().regex(/^[a-z0-9]{8,32}$/),
    to: z.string().regex(/^[a-z0-9]{1,32}$/),
    code: z.string().regex(/^[a-z0-9]{4}$/),
    sentAt: z.number().min(0),
    claimed: z.literal(false).optional(),
});

/** Validates an event's content. Claimed reveals and anything malformed give null. */
export function parseMapReveal(content: string): MapRevealPayload | null {
    let raw: unknown;
    try {
        raw = JSON.parse(content);
    } catch {
        return null;
    }
    const parsed = PayloadSchema.safeParse(raw);
    if (!parsed.success) {
        return null;
    }
    const { id, to, code, sentAt } = parsed.data;
    return { id, to, code, sentAt };
}

/**
 * Adds a revealed marker, once per reveal id. Returns null, changing nothing, when the reveal was
 * already applied. A marker the character already has only records the id.
 */
export function receiveMapReveal(
    save: RawCharacter,
    revealId: string,
    code: string,
): Partial<Pick<RawCharacter, 'mapCodes' | 'receivedTransfers'>> | null {
    if (save.receivedTransfers.includes(revealId)) {
        return null;
    }
    const receivedTransfers = [...save.receivedTransfers, revealId].slice(-MAX_RECEIVED_TRANSFERS);
    return save.mapCodes.includes(code)
        ? { receivedTransfers }
        : { mapCodes: [...save.mapCodes, code], receivedTransfers };
}

/** What a reveal event says, as the Overseer reads it: a reveal, or the claim that replaced it. */
export type MapRevealStatus =
    | { id: string; claimed: false; to: string; code: string }
    | { id: string; claimed: true };

const ClaimSchema = z.object({
    id: z.string().regex(/^[a-z0-9]{8,32}$/),
    claimed: z.literal(true),
});

export function parseMapRevealStatus(content: string): MapRevealStatus | null {
    const payload = parseMapReveal(content);
    if (payload) {
        return { id: payload.id, claimed: false, to: payload.to, code: payload.code };
    }
    let raw: unknown;
    try {
        raw = JSON.parse(content);
    } catch {
        return null;
    }
    const parsed = ClaimSchema.safeParse(raw);
    return parsed.success ? { id: parsed.data.id, claimed: true } : null;
}

/**
 * A reveal the Overseer has seen. `to` and `code` come from the reveal itself (a claim alone does
 * not carry them); `claimedAt` is the claim's relay time, in ms.
 */
export type TrackedReveal = { to?: string; code?: string; claimedAt?: number };

/** Records one reveal event. Events arrive in any order: a claim never becomes unclaimed. */
export function trackReveal(
    tracked: ReadonlyMap<string, TrackedReveal>,
    status: MapRevealStatus,
    createdAtMs: number,
): Map<string, TrackedReveal> {
    const known = tracked.get(status.id) ?? {};
    const next = status.claimed
        ? { ...known, claimedAt: Math.max(known.claimedAt ?? 0, createdAtMs) }
        : { ...known, to: status.to, code: status.code };
    return new Map(tracked).set(status.id, next);
}

/**
 * The markers sent to each player that their sheet does not show yet, by member id. A reveal stops
 * being pending when the sheet has the code, or when it was claimed and a newer sheet still lacks
 * it (the player deleted the marker).
 */
export function pendingReveals(
    tracked: Iterable<TrackedReveal>,
    sheets: ReadonlyMap<string, { save: { mapCodes: readonly string[] }; updatedAt: number }>,
): Map<string, Set<string>> {
    const pending = new Map<string, Set<string>>();
    for (const { to, code, claimedAt } of tracked) {
        if (!to || !code) {
            continue;
        }
        const sheet = sheets.get(to);
        if (sheet?.save.mapCodes.includes(code)) {
            continue;
        }
        if (claimedAt !== undefined && sheet && sheet.updatedAt >= claimedAt) {
            continue;
        }
        pending.set(to, (pending.get(to) ?? new Set()).add(code));
    }
    return pending;
}
