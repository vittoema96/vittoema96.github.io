import { createElement, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import type { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import {
    addItem,
    receiveItem,
    takeItem,
    type TransferItem,
} from '@/features/character/save/inventoryOps.ts';
import { deriveGroupSecret } from '@/features/party/groupSync.ts';
import { now as clockNow } from '@/features/party/clock.ts';
import { publishTransfer, subscribeTransfers } from '@/features/party/groupRelay.ts';
import {
    CLAIMED_TTL_S,
    newTransferId,
    serializeClaimed,
    serializeTransferPayload,
    TRANSFER_TTL_S,
    type ItemTransferPayload,
} from '@/features/party/itemTransfer.ts';
import type { RosterMember } from '@/app/party/useGroup.ts';
import TransferToast, { type TransferLogEntry } from '@/app/party/TransferToast.tsx';
import { useToastLog } from '@/app/shell/useToastLog.ts';
import { useAddressedInbox, type AddressedEventKind } from '@/app/party/useAddressedInbox.ts';

const TRANSFER_TOAST_ID = 'party-transfers';

const renderTransferLog = (entries: readonly TransferLogEntry[]) =>
    createElement(TransferToast, { entries: [...entries] });

const ITEM_TRANSFERS: AddressedEventKind<ItemTransferPayload> = {
    subscribe: (secret, memberId, onEvent) => subscribeTransfers(secret, memberId, onEvent),
    apply: (save, payload) => receiveItem(save, payload.id, payload.item),
    claim: (secret, payload, createdAt) =>
        publishTransfer(secret, {
            transferId: payload.id,
            recipientId: payload.to,
            content: serializeClaimed(payload.id),
            ttlSeconds: CLAIMED_TTL_S,
            minCreatedAt: createdAt + 1,
        }),
    claimError: 'Item transfer claim could not be published',
};

export type SendItem = (
    recipient: Pick<RosterMember, 'memberId' | 'name'>,
    stack: CharacterItem | CustomItem,
    quantity: number,
) => Promise<void>;

/**
 * Item transfers of the active character: receives the items party members send it, and sends
 * items to them. Must be used inside the character and popup providers.
 */
export function useItemTransfers(code: string | null, memberId: string, myName: string) {
    const { t } = useTranslation();
    const { updateCharacter } = useCharacter();
    const { showToast } = usePopup();

    // Everything sent and received while the transfer toast stays open is listed in it.
    const logTransfer = useToastLog<TransferLogEntry>(TRANSFER_TOAST_ID, renderTransferLog);

    // Receive: offers sent while offline are read on connect, new ones arrive live.
    const onReceived = useCallback(
        (payload: ItemTransferPayload) =>
            logTransfer({ direction: 'received', person: payload.fromName, item: payload.item }),
        [logTransfer],
    );
    useAddressedInbox(code, memberId, ITEM_TRANSFERS, onReceived);

    const sendItem: SendItem = useCallback(
        async (recipient, stack, quantity) => {
            const { uid } = stack;
            if (!code || !memberId || !uid) {
                return;
            }
            // Take the items first: what is sent is exactly what left the inventory.
            let taken: TransferItem | null = null;
            updateCharacter(prev => {
                const result = takeItem(prev, uid, quantity);
                taken = result?.item ?? null;
                return result?.change ?? {};
            });
            const item = taken as TransferItem | null;
            if (!item) {
                showToast(t('itemNoLongerAvailable'));
                return;
            }
            const transferId = newTransferId();
            let accepted = 0;
            try {
                accepted = await publishTransfer(await deriveGroupSecret(code), {
                    transferId,
                    recipientId: recipient.memberId,
                    content: serializeTransferPayload({
                        id: transferId,
                        from: memberId,
                        fromName: myName,
                        to: recipient.memberId,
                        item,
                        sentAt: clockNow(),
                    }),
                    ttlSeconds: TRANSFER_TTL_S,
                });
            } catch (error) {
                // Treated like no relay accepting it: the items go back below.
                console.error('Item transfer could not be published', error);
            }
            if (accepted >= 1) {
                logTransfer({ direction: 'sent', person: recipient.name, item });
                return;
            }
            // No relay has it: nobody can receive it, so the items go back.
            updateCharacter(prev => (prev.memberId === memberId ? addItem(prev, item) : {}));
            showToast(t('partyItemSendFailed', { name: recipient.name || t('partyUnnamed') }));
        },
        [code, memberId, myName, updateCharacter, showToast, logTransfer, t],
    );

    return { sendItem };
}
