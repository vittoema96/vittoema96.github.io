import { createElement, useCallback } from 'react';
import { findMarker } from '@/app/map/regionMarkers.ts';
import MapRevealToast, { type MapRevealLogEntry } from '@/app/map/MapRevealToast.tsx';
import { useToastLog } from '@/app/shell/useToastLog.ts';
import { useAddressedInbox, type AddressedEventKind } from '@/app/party/useAddressedInbox.ts';
import { publishMapReveal, subscribeMapReveals } from '@/features/party/groupRelay.ts';
import { CLAIMED_TTL_S, serializeClaimed } from '@/features/party/itemTransfer.ts';
import { receiveMapReveal, type MapRevealPayload } from '@/features/party/mapReveal.ts';

const MAP_REVEAL_TOAST_ID = 'map-reveals';

const renderRevealLog = (entries: readonly MapRevealLogEntry[]) =>
    createElement(MapRevealToast, { entries: [...entries], direction: 'received' });

const MAP_REVEALS: AddressedEventKind<MapRevealPayload> = {
    subscribe: (secret, memberId, onEvent) => subscribeMapReveals(secret, memberId, onEvent),
    apply: (save, payload) => receiveMapReveal(save, payload.id, payload.code),
    claim: (secret, payload, createdAt) =>
        publishMapReveal(secret, {
            revealId: payload.id,
            recipientId: payload.to,
            content: serializeClaimed(payload.id),
            ttlSeconds: CLAIMED_TTL_S,
            minCreatedAt: createdAt + 1,
        }),
    claimError: 'Map reveal claim could not be published',
};

/**
 * Map markers the Overseer reveals to the active character: each is added to `mapCodes` once,
 * with a toast. Reveals sent while offline are read on connect. Must be used inside the character
 * and popup providers.
 */
export function useMapReveals(code: string | null, memberId: string) {
    // Markers revealed while the toast stays open (several arrive together on connect) are listed
    // in it.
    const logReveal = useToastLog<MapRevealLogEntry>(MAP_REVEAL_TOAST_ID, renderRevealLog);
    const onRevealed = useCallback(
        (payload: MapRevealPayload, change: { mapCodes?: unknown }) => {
            // A marker the character already had is claimed without a toast
            if (change.mapCodes !== undefined) {
                logReveal({ marker: findMarker(payload.code)?.id ?? payload.code });
            }
        },
        [logReveal],
    );
    useAddressedInbox(code, memberId, MAP_REVEALS, onRevealed);
}
