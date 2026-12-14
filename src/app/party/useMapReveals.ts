import { createElement, useEffect, useRef } from 'react';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { findMarker } from '@/app/map/regionMarkers.ts';
import MapRevealToast, { type MapRevealLogEntry } from '@/app/map/MapRevealToast.tsx';
import { deriveGroupSecret } from '@/features/party/groupSync.ts';
import {
    publishMapReveal,
    subscribeMapReveals,
    type ReceivedMapReveal,
} from '@/features/party/groupRelay.ts';
import { CLAIMED_TTL_S, serializeClaimed } from '@/features/party/itemTransfer.ts';
import { receiveMapReveal } from '@/features/party/mapReveal.ts';

const MAP_REVEAL_TOAST_ID = 'map-reveals';

/**
 * Map markers the Overseer reveals to the active character: each is added to `mapCodes` once,
 * with a toast. Reveals sent while offline are read on connect. Must be used inside the character
 * and popup providers.
 */
export function useMapReveals(code: string | null, memberId: string) {
    const { updateCharacter } = useCharacter();
    const { showToast } = usePopup();
    // Markers revealed while the toast stays open (several arrive together on connect): it lists
    // all of them. Closing the toast, or another toast replacing it, starts a new list.
    const revealedRef = useRef<MapRevealLogEntry[]>([]);

    useEffect(() => {
        if (!code || !memberId) {
            return;
        }
        let cancelled = false;
        let closeSubscription: (() => void) | null = null;

        const onReveal = (secret: Uint8Array, { payload, createdAt }: ReceivedMapReveal) => {
            if (cancelled || payload.to !== memberId) {
                return;
            }
            let added = false;
            updateCharacter(prev => {
                // The active character may have changed since the reveal was read.
                const update =
                    prev.memberId === payload.to
                        ? receiveMapReveal(prev, payload.id, payload.code)
                        : null;
                added = update?.mapCodes !== undefined;
                return update ?? {};
            });
            if (added) {
                revealedRef.current = [
                    ...revealedRef.current,
                    { marker: findMarker(payload.code)?.id ?? payload.code },
                ];
                showToast(
                    createElement(MapRevealToast, {
                        entries: revealedRef.current,
                        direction: 'received',
                    }),
                    'info',
                    {
                        id: MAP_REVEAL_TOAST_ID,
                        onDismiss: () => {
                            revealedRef.current = [];
                        },
                    },
                );
            }
            // Claim it (also when it was already applied), so the relays stop serving it.
            void publishMapReveal(secret, {
                revealId: payload.id,
                recipientId: payload.to,
                content: serializeClaimed(payload.id),
                ttlSeconds: CLAIMED_TTL_S,
                minCreatedAt: createdAt + 1,
            }).catch(error => console.error('Map reveal claim could not be published', error));
        };

        void (async () => {
            const secret = await deriveGroupSecret(code);
            if (cancelled) {
                return;
            }
            closeSubscription = subscribeMapReveals(secret, memberId, reveal =>
                onReveal(secret, reveal),
            );
        })();

        return () => {
            cancelled = true;
            closeSubscription?.();
        };
    }, [code, memberId, updateCharacter, showToast]);
}
