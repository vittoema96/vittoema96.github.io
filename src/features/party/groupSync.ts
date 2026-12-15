// Group sync rules (pure logic, no network, so they can be unit-tested).
//
// Model: every character in a group publishes ONE replaceable Nostr event (NIP-78, kind 30078)
// containing its own details, a heartbeat and the group PA value it last set (`ap`). Only that
// character's device writes that event, so no device can overwrite another's data.
// The group PA is ONE shared value: the `ap` with the newest time wins. Two players pressing +1
// at the same moment both write the same value, so the pool grows by 1, not 2.
//
// Before shared values (save groupPA without `ap`), each member published a contribution (`pa`)
// and the group PA was their sum. Until somebody changes the PA, the group still shows that sum,
// so updating the app keeps the value the table had; the first change starts from it.

import { now as clockNow } from '@/features/party/clock.ts';
import {
    formatPartyCode,
    MAX_ORIGIN_LENGTH,
    MAX_PARTY_AP,
    MAX_PARTY_AP_BONUS,
    MAX_PLAYER_LEVEL,
    MAX_PLAYER_NAME_LENGTH,
} from '@/features/party/partyPool.ts';

export const GROUP_EVENT_KIND = 30078;
export const MEMBER_TAG = 'pb3k-member';
export const GROUP_RELAYS = [
    'wss://relay.damus.io',
    'wss://nos.lol',
    'wss://relay.primal.net',
    'wss://relay.snort.social',
];

/** How often an open app refreshes its heartbeat and re-reads the group. */
export const HEARTBEAT_MS = 60_000;
/** A member counts as online if its heartbeat is newer than this (two missed heartbeats). */
export const ONLINE_WINDOW_MS = 2.5 * HEARTBEAT_MS;
/** Publishing gives up for now after this many failed attempts; the next trigger resets it. */
export const MAX_PUBLISH_ATTEMPTS = 8;
/** Relays must accept a write from at least this many relays to count as synced. */
export const MIN_RELAY_ACCEPTS = 2;

const PUBLISH_BASE_MS = 1000;
const PUBLISH_MAX_MS = 60_000;
const PA_LIMIT = 999;

/** A group PA value set by one member, and when (corrected ms, see clock.ts). */
export type SharedAP = { value: number; at: number };

/** Content of one member's event. */
export type GroupMemberPayload = {
    name: string;
    origin: string;
    level: number;
    /** Legacy contribution (sum model), frozen: only read while no member has set `ap`. */
    pa: number;
    /** Group PA this member last set, or null if it never set one. */
    ap: SharedAP | null;
    /** How much this member raises the group PA maximum (Inspirational). 0 in older apps. */
    apMaxBonus: number;
    /** Heartbeat time (ms). Used for the online/offline state. */
    seenAt: number;
    /** Version time (ms). Strictly increasing per member. */
    updatedAt: number;
    /** True when the character left the group. */
    left: boolean;
};

/** Local copy kept on the character. */
export type GroupLocal = {
    code: string;
    /** Legacy contribution (sum model), kept and published unchanged. */
    myPA: number;
    /** Group PA this character last set, null until it sets one. */
    ap: SharedAP | null;
    /** True while the latest value has not been accepted by enough relays. */
    pending: boolean;
};

/** Derives the Nostr secret key from the party code, so players share only the code. */
export async function deriveGroupSecret(code: string): Promise<Uint8Array> {
    const data = new TextEncoder().encode(`pb3k-party-v1:${formatPartyCode(code)}`);
    return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

/**
 * Derives the group secret of `code`, then calls `subscribe` with it. Returns the function that
 * closes the subscription, also when it is called before the secret is ready; `isActive` turns
 * false once it was called, for events still on their way.
 */
export function subscribeWithGroupSecret(
    code: string,
    subscribe: (secret: Uint8Array, isActive: () => boolean) => () => void,
): () => void {
    let active = true;
    let close: (() => void) | null = null;
    void deriveGroupSecret(code).then(secret => {
        if (active) {
            close = subscribe(secret, () => active);
        }
    });
    return () => {
        active = false;
        close?.();
    };
}

export function memberDTag(memberId: string): string {
    return `${MEMBER_TAG}:${memberId}`;
}

/** Stable random id for a character, generated once when it joins a group. */
export function newMemberId(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    return Array.from(bytes, b => (b % 36).toString(36)).join('');
}

export function serializeMemberPayload(payload: GroupMemberPayload): string {
    return JSON.stringify({ v: 3, ...payload });
}

/** Validates an event's content. Anything malformed is rejected, never partly used. */
export function parseMemberPayload(content: string): GroupMemberPayload | null {
    let parsed: unknown;
    try {
        parsed = JSON.parse(content);
    } catch {
        return null;
    }
    if (typeof parsed !== 'object' || parsed === null) {
        return null;
    }
    const v = parsed as Record<string, unknown>;
    const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
    const ap = parseSharedAP(v['ap']);
    const apMaxBonus = v['apMaxBonus'] ?? 0;
    if (
        ap === undefined ||
        !isNumber(apMaxBonus) ||
        !Number.isInteger(apMaxBonus) ||
        apMaxBonus < 0 ||
        apMaxBonus > MAX_PARTY_AP_BONUS ||
        typeof v['name'] !== 'string' ||
        typeof v['origin'] !== 'string' ||
        !isNumber(v['level']) ||
        !Number.isInteger(v['level']) ||
        v['level'] < 0 ||
        v['level'] > MAX_PLAYER_LEVEL ||
        !isNumber(v['pa']) ||
        !Number.isInteger(v['pa']) ||
        Math.abs(v['pa']) > PA_LIMIT ||
        !isNumber(v['seenAt']) ||
        v['seenAt'] < 0 ||
        !isNumber(v['updatedAt']) ||
        v['updatedAt'] < 0
    ) {
        return null;
    }
    return {
        name: v['name'].trim().slice(0, MAX_PLAYER_NAME_LENGTH),
        origin: v['origin'].slice(0, MAX_ORIGIN_LENGTH),
        level: v['level'],
        pa: v['pa'],
        seenAt: v['seenAt'],
        updatedAt: v['updatedAt'],
        left: v['left'] === true,
        ap,
        apMaxBonus,
    };
}

/** null when absent (older apps), undefined when malformed (the whole entry is rejected). */
function parseSharedAP(raw: unknown): SharedAP | null | undefined {
    if (raw === undefined || raw === null) {
        return null;
    }
    if (typeof raw !== 'object') {
        return undefined;
    }
    const { value, at } = raw as Record<string, unknown>;
    const valid =
        typeof value === 'number' &&
        Number.isInteger(value) &&
        value >= 0 &&
        value <= MAX_PARTY_AP + MAX_PARTY_AP_BONUS &&
        typeof at === 'number' &&
        Number.isFinite(at) &&
        at >= 0;
    return valid ? { value, at } : undefined;
}

/** The newest value among the members' `ap` (ties go to the larger member id), or null. */
export function latestSharedAP(
    claims: Iterable<[string, SharedAP | null | undefined]>,
): SharedAP | null {
    let best: { memberId: string; ap: SharedAP } | null = null;
    for (const [memberId, ap] of claims) {
        if (
            ap &&
            (!best || ap.at > best.ap.at || (ap.at === best.ap.at && memberId > best.memberId))
        ) {
            best = { memberId, ap };
        }
    }
    return best?.ap ?? null;
}

/**
 * The group PA: the newest shared value, own local one included (left members count too, their
 * value was the last one set). While nobody has set one, the legacy sum of contributions, with
 * time 0. The own entry on the relays is ignored: the local copy is the newer one.
 */
export function groupAP(
    members: Map<string, GroupMemberPayload>,
    selfId: string,
    local: Pick<GroupLocal, 'myPA' | 'ap'>,
    max: number = MAX_PARTY_AP,
): SharedAP {
    const others = [...members].filter(([memberId]) => memberId !== selfId);
    const latest = latestSharedAP([
        ...others.map(([memberId, entry]) => [memberId, entry.ap] as [string, SharedAP | null]),
        [selfId, local.ap],
    ]);
    // A value set while the maximum was higher (a member with Inspirational left) is cut down
    return latest
        ? { ...latest, value: clampGroupAP(latest.value, max) }
        : { value: clampGroupAP(sumContributions(others) + local.myPA, max), at: 0 };
}

/**
 * The group PA maximum: the base one plus every member's bonus (Inspirational), own one from the
 * character. Members who left do not count; offline ones still do.
 */
export function groupMaxAP(
    members: Map<string, GroupMemberPayload>,
    selfId: string,
    selfBonus: number,
): number {
    let bonus = selfBonus;
    for (const [memberId, entry] of members) {
        if (memberId !== selfId && !entry.left) {
            bonus += entry.apMaxBonus;
        }
    }
    return MAX_PARTY_AP + Math.min(MAX_PARTY_AP_BONUS, bonus);
}

/** Sum of contributions, optionally skipping one member (usually yourself). Left members still count. */
export function sumContributions(
    members: Iterable<[string, GroupMemberPayload]>,
    excludeMemberId?: string,
): number {
    let total = 0;
    for (const [memberId, payload] of members) {
        if (memberId !== excludeMemberId) {
            total += payload.pa;
        }
    }
    return total;
}

/** Clamps a group value to the allowed range. */
export function clampGroupAP(value: number, max: number = MAX_PARTY_AP): number {
    return Math.max(0, Math.min(max, value));
}

export function isOnline(entry: GroupMemberPayload | undefined, now: number = clockNow()): boolean {
    return Boolean(entry && !entry.left && now - entry.seenAt < ONLINE_WINDOW_MS);
}

/** Next version stamp: the current time, but always larger than the previous one from this device. */
export function nextStamp(previous: number, now: number = clockNow()): number {
    return Math.max(now, previous + 1);
}

/**
 * Relay `created_at` (seconds) for a replaceable event: the current second, but always larger than
 * the previous one from this device. Relays keep the lowest event id when two versions share a
 * second, so two publishes in the same second could leave the older value on the relay.
 */
export function nextCreatedAt(previous: number, nowMs: number = clockNow()): number {
    return Math.max(Math.floor(nowMs / 1000), previous + 1);
}

/** Exponential backoff for publishing, capped. */
export function publishRetryDelayMs(attempt: number): number {
    return Math.min(PUBLISH_MAX_MS, PUBLISH_BASE_MS * 2 ** Math.min(attempt, 16));
}
