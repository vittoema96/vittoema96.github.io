// Network side of group sync: writes, reads and live subscriptions on public Nostr relays.
import { SimplePool, finalizeEvent, getPublicKey, verifyEvent, type Event } from 'nostr-tools';
import {
    GROUP_EVENT_KIND,
    GROUP_RELAYS,
    MEMBER_TAG,
    memberDTag,
    nextCreatedAt,
    parseMemberPayload,
    serializeMemberPayload,
    type GroupMemberPayload,
} from '@/features/party/groupSync.ts';
import {
    parseTransferPayload,
    recipientTag,
    TRANSFER_TAG,
    transferDTag,
    type ItemTransferPayload,
} from '@/features/party/itemTransfer.ts';
import { SHEET_TAG, sheetDTag, sheetMemberId } from '@/features/party/sheetSnapshot.ts';

const READ_TIMEOUT_MS = 4000;
const WRITE_TIMEOUT_MS = 5000;

let pool: SimplePool | null = null;
/** Last `created_at` this device used, so every publish is strictly newer (see nextCreatedAt). */
let lastCreatedAt = 0;
const getPool = () => (pool ??= new SimplePool());

/** True when at least one relay currently has an open connection. */
export function anyRelayConnected(): boolean {
    return [...getPool().listConnectionStatus().values()].some(Boolean);
}

function memberIdOf(event: Event): string | null {
    const d = event.tags.find(tag => tag[0] === 'd')?.[1];
    return d?.startsWith(`${MEMBER_TAG}:`) ? d.slice(MEMBER_TAG.length + 1) : null;
}

/** Returns the member and payload for a valid event, or null. */
function parseMemberEvent(event: Event | null | undefined) {
    if (!event || !verifyEvent(event)) {
        return null;
    }
    const memberId = memberIdOf(event);
    const payload = parseMemberPayload(event.content);
    return memberId && payload ? { memberId, payload } : null;
}

/**
 * Writes one member's entry. Resolves to the number of relays that accepted it.
 * Callers treat fewer than MIN_RELAY_ACCEPTS as "not safely stored yet".
 */
export async function publishMember(
    secret: Uint8Array,
    memberId: string,
    payload: GroupMemberPayload,
): Promise<number> {
    lastCreatedAt = nextCreatedAt(lastCreatedAt);
    const event = finalizeEvent(
        {
            kind: GROUP_EVENT_KIND,
            created_at: lastCreatedAt,
            tags: [
                ['d', memberDTag(memberId)],
                ['t', MEMBER_TAG],
            ],
            content: serializeMemberPayload(payload),
        },
        secret,
    );
    const results = await Promise.allSettled(
        getPool().publish(GROUP_RELAYS, event, { maxWait: WRITE_TIMEOUT_MS }),
    );
    return results.filter(result => result.status === 'fulfilled').length;
}

/**
 * Latest entry of every member, read from ALL relays together. For each member the entry with
 * the newest `updatedAt` wins, so a relay that is behind cannot hide newer data.
 */
export async function fetchMembers(secret: Uint8Array): Promise<Map<string, GroupMemberPayload>> {
    const events = await getPool().querySync(
        GROUP_RELAYS,
        { kinds: [GROUP_EVENT_KIND], authors: [getPublicKey(secret)], '#t': [MEMBER_TAG] },
        { maxWait: READ_TIMEOUT_MS },
    );
    const members = new Map<string, GroupMemberPayload>();
    for (const event of events) {
        const parsed = parseMemberEvent(event);
        if (parsed && (members.get(parsed.memberId)?.updatedAt ?? -1) < parsed.payload.updatedAt) {
            members.set(parsed.memberId, parsed.payload);
        }
    }
    return members;
}

/** Calls `onMember` for every valid member entry the relays send, now or later. */
export function subscribeMembers(
    secret: Uint8Array,
    onMember: (memberId: string, payload: GroupMemberPayload) => void,
): () => void {
    const closer = getPool().subscribeMany(
        GROUP_RELAYS,
        { kinds: [GROUP_EVENT_KIND], authors: [getPublicKey(secret)], '#t': [MEMBER_TAG] },
        {
            onevent(event) {
                const parsed = parseMemberEvent(event);
                if (parsed) {
                    onMember(parsed.memberId, parsed.payload);
                }
            },
        },
    );
    return () => closer.close();
}

/** A valid transfer offer read from the relays, with its relay time (seconds). */
export type ReceivedTransfer = { payload: ItemTransferPayload; createdAt: number };

function parseTransferEvent(event: Event | null | undefined): ReceivedTransfer | null {
    if (!event || !verifyEvent(event)) {
        return null;
    }
    const payload = parseTransferPayload(event.content);
    const d = event.tags.find(tag => tag[0] === 'd')?.[1];
    return payload && d === transferDTag(payload.id)
        ? { payload, createdAt: event.created_at }
        : null;
}

/**
 * Writes one transfer event (an offer, or its claimed replacement). `minCreatedAt` makes a claim
 * newer than the offer it replaces, whatever the two devices' clocks say. Resolves to the number
 * of relays that accepted it.
 */
export async function publishTransfer(
    secret: Uint8Array,
    event: {
        transferId: string;
        recipientId: string;
        content: string;
        ttlSeconds: number;
        minCreatedAt?: number;
    },
): Promise<number> {
    lastCreatedAt = Math.max(nextCreatedAt(lastCreatedAt), event.minCreatedAt ?? 0);
    const signed = finalizeEvent(
        {
            kind: GROUP_EVENT_KIND,
            created_at: lastCreatedAt,
            tags: [
                ['d', transferDTag(event.transferId)],
                ['t', TRANSFER_TAG],
                ['t', recipientTag(event.recipientId)],
                ['expiration', String(lastCreatedAt + event.ttlSeconds)],
            ],
            content: event.content,
        },
        secret,
    );
    const results = await Promise.allSettled(
        getPool().publish(GROUP_RELAYS, signed, { maxWait: WRITE_TIMEOUT_MS }),
    );
    return results.filter(result => result.status === 'fulfilled').length;
}

function transferFilter(secret: Uint8Array, recipientId: string) {
    return {
        kinds: [GROUP_EVENT_KIND],
        authors: [getPublicKey(secret)],
        '#t': [recipientTag(recipientId)],
    };
}

/**
 * Calls `onTransfer` for every offer addressed to `recipientId`: first those stored on the relays
 * (the filter has no `since`), then new ones as they arrive. Claimed ones are skipped.
 */
export function subscribeTransfers(
    secret: Uint8Array,
    recipientId: string,
    onTransfer: (transfer: ReceivedTransfer) => void,
): () => void {
    const closer = getPool().subscribeMany(GROUP_RELAYS, transferFilter(secret, recipientId), {
        onevent(event) {
            const parsed = parseTransferEvent(event);
            if (parsed) {
                onTransfer(parsed);
            }
        },
    });
    return () => closer.close();
}

/**
 * Writes this member's sheet snapshot (replaces the previous one). Resolves to the number of
 * relays that accepted it.
 */
export async function publishSheet(
    secret: Uint8Array,
    memberId: string,
    content: string,
): Promise<number> {
    lastCreatedAt = nextCreatedAt(lastCreatedAt);
    const event = finalizeEvent(
        {
            kind: GROUP_EVENT_KIND,
            created_at: lastCreatedAt,
            tags: [
                ['d', sheetDTag(memberId)],
                ['t', SHEET_TAG],
            ],
            content,
        },
        secret,
    );
    const results = await Promise.allSettled(
        getPool().publish(GROUP_RELAYS, event, { maxWait: WRITE_TIMEOUT_MS }),
    );
    return results.filter(result => result.status === 'fulfilled').length;
}

/** A sheet event as read from the relays: still encrypted, with its relay time (seconds). */
export type SheetEvent = { memberId: string; content: string; createdAt: number };

/**
 * Calls `onSheet` for every member's sheet the relays send: first the stored ones, then new ones.
 * Events are not decrypted here; the caller keeps the newest per member.
 */
export function subscribeSheets(
    secret: Uint8Array,
    onSheet: (sheet: SheetEvent) => void,
): () => void {
    const closer = getPool().subscribeMany(
        GROUP_RELAYS,
        { kinds: [GROUP_EVENT_KIND], authors: [getPublicKey(secret)], '#t': [SHEET_TAG] },
        {
            onevent(event) {
                if (!verifyEvent(event)) {
                    return;
                }
                const memberId = sheetMemberId(event.tags.find(tag => tag[0] === 'd')?.[1]);
                if (memberId) {
                    onSheet({ memberId, content: event.content, createdAt: event.created_at });
                }
            },
        },
    );
    return () => closer.close();
}
