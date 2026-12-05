// Item transfers between party members (pure logic, no network, so they can be unit-tested).
//
// Model: the sender takes the items out of its inventory and publishes ONE replaceable event per
// transfer, signed with the group key and tagged with the recipient's member id. The recipient
// adds the item once (it remembers the transfer id in its save), then replaces the event with a
// "claimed" version so the relays stop serving the offer. Events expire on the relays (NIP-40).

import { z } from 'zod';
import { CharacterItemSchema, CustomItemSchema } from '@/features/character/save/saveFormat.ts';
import type { TransferItem } from '@/features/character/save/inventoryOps.ts';
import { MAX_PLAYER_NAME_LENGTH } from '@/features/party/partyPool.ts';

export const TRANSFER_TAG = 'pb3k-transfer';
/** Offers expire on the relays after this long: an item nobody claims is lost. */
export const TRANSFER_TTL_S = 30 * 24 * 60 * 60;
/** The claimed version only has to outlive relay propagation. */
export const CLAIMED_TTL_S = 24 * 60 * 60;
/** Largest stack sent in one transfer. */
export const MAX_TRANSFER_QUANTITY = 9999;

const MEMBER_ID = z.string().regex(/^[a-z0-9]{1,32}$/);

export type ItemTransferPayload = {
    /** Transfer id: one event, received at most once. */
    id: string;
    /** Sender's member id and name (the name is shown to the recipient). */
    from: string;
    fromName: string;
    /** Recipient's member id. */
    to: string;
    item: TransferItem;
    sentAt: number;
};

export function transferDTag(transferId: string): string {
    return `${TRANSFER_TAG}:${transferId}`;
}

/** Tag value relays filter on, so a member reads only the transfers addressed to it. */
export function recipientTag(memberId: string): string {
    return `${TRANSFER_TAG}-to:${memberId}`;
}

/** Random transfer id: 16 lowercase alphanumerics. */
export function newTransferId(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, b => (b % 36).toString(36)).join('');
}

export function serializeTransferPayload(payload: ItemTransferPayload): string {
    return JSON.stringify({ v: 1, ...payload });
}

/** Content of the event that replaces a received offer. */
export function serializeClaimed(transferId: string): string {
    return JSON.stringify({ v: 1, id: transferId, claimed: true });
}

/** Longest custom name kept on a received item: longer ones are cut, never rejected. */
export const MAX_TRANSFER_NAME_LENGTH = 64;

const DatabaseItemSchema = CharacterItemSchema.pick({ id: true, customName: true, mods: true })
    .extend({
        id: z.string().min(1).max(64),
        // Renaming has no length limit: rejecting a long name would lose the item, which has
        // already left the sender's inventory.
        customName: z
            .string()
            .transform(name => name.trim().slice(0, MAX_TRANSFER_NAME_LENGTH))
            .optional(),
    })
    .strip();

const PayloadSchema = z.object({
    id: z.string().regex(/^[a-z0-9]{8,32}$/),
    from: MEMBER_ID,
    fromName: z.string(),
    to: MEMBER_ID,
    sentAt: z.number().min(0),
    claimed: z.literal(false).optional(),
    item: z.unknown(),
});

/**
 * Validates an event's content. Claimed transfers and anything malformed give null: an offer is
 * either used whole or ignored.
 */
export function parseTransferPayload(content: string): ItemTransferPayload | null {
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
    const item = parseTransferItem(parsed.data.item);
    if (!item) {
        return null;
    }
    const { id, from, fromName, to, sentAt } = parsed.data;
    return {
        id,
        from,
        fromName: fromName.trim().slice(0, MAX_PLAYER_NAME_LENGTH),
        to,
        item,
        sentAt,
    };
}

function parseTransferItem(raw: unknown): TransferItem | null {
    if (typeof raw !== 'object' || raw === null) {
        return null;
    }
    const quantity = (raw as { quantity?: unknown }).quantity;
    if (
        typeof quantity !== 'number' ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > MAX_TRANSFER_QUANTITY
    ) {
        return null;
    }
    if ('id' in raw) {
        const item = DatabaseItemSchema.safeParse(raw);
        if (!item.success) {
            return null;
        }
        const { id, mods, customName } = item.data;
        return customName ? { id, quantity, mods, customName } : { id, quantity, mods };
    }
    const custom = CustomItemSchema.omit({ uid: true }).strip().safeParse(raw);
    return custom.success ? { ...custom.data, quantity } : null;
}
