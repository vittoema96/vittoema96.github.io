import { createElement, useCallback, useEffect, useRef } from 'react';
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
import {
    publishTransfer,
    subscribeTransfers,
    type ReceivedTransfer,
} from '@/features/party/groupRelay.ts';
import {
    CLAIMED_TTL_S,
    newTransferId,
    serializeClaimed,
    serializeTransferPayload,
    TRANSFER_TTL_S,
} from '@/features/party/itemTransfer.ts';
import type { RosterMember } from '@/app/party/useGroup.ts';
import TransferToast, { type TransferLogEntry } from '@/app/party/TransferToast.tsx';

const TRANSFER_TOAST_ID = 'party-transfers';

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

    // Everything sent and received while the transfer toast stays open: it lists all of it.
    // Closing the toast (or another toast replacing it) starts a new list.
    const logRef = useRef<TransferLogEntry[]>([]);
    const logTransfer = useCallback(
        (entry: TransferLogEntry) => {
            logRef.current = [...logRef.current, entry];
            showToast(createElement(TransferToast, { entries: logRef.current }), 'info', {
                id: TRANSFER_TOAST_ID,
                onDismiss: () => {
                    logRef.current = [];
                },
            });
        },
        [showToast],
    );

    // Receive: offers sent while offline are read on connect, new ones arrive live.
    useEffect(() => {
        if (!code || !memberId) {
            return;
        }
        let cancelled = false;
        let closeSubscription: (() => void) | null = null;

        const onTransfer = (secret: Uint8Array, { payload, createdAt }: ReceivedTransfer) => {
            if (cancelled || payload.to !== memberId) {
                return;
            }
            let received = false;
            updateCharacter(prev => {
                // The active character may have changed since the offer was read.
                const update =
                    prev.memberId === payload.to
                        ? receiveItem(prev, payload.id, payload.item)
                        : null;
                received = update !== null;
                return update ?? {};
            });
            if (received) {
                logTransfer({
                    direction: 'received',
                    person: payload.fromName,
                    item: payload.item,
                });
            }
            // Claim it (also when it was already received), so the relays stop serving it.
            void publishTransfer(secret, {
                transferId: payload.id,
                recipientId: payload.to,
                content: serializeClaimed(payload.id),
                ttlSeconds: CLAIMED_TTL_S,
                minCreatedAt: createdAt + 1,
            }).catch(error => console.error('Item transfer claim could not be published', error));
        };

        void (async () => {
            const secret = await deriveGroupSecret(code);
            if (cancelled) {
                return;
            }
            closeSubscription = subscribeTransfers(secret, memberId, transfer =>
                onTransfer(secret, transfer),
            );
        })();

        return () => {
            cancelled = true;
            closeSubscription?.();
        };
    }, [code, memberId, updateCharacter, logTransfer]);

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
