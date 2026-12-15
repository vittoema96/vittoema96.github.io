import { useEffect } from 'react';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import type { RawCharacter } from '@/features/character/model/types.ts';
import type { CharacterUpdate } from '@/features/character/save/applyUpdate.ts';
import { subscribeWithGroupSecret } from '@/features/party/groupSync.ts';

type AddressedPayload = { id: string; to: string };

/** One kind of event a party member sends to another (an item transfer, a map reveal). */
export interface AddressedEventKind<P extends AddressedPayload> {
    /** Calls `onEvent` for every event addressed to `memberId`, stored or new. */
    subscribe: (
        secret: Uint8Array,
        memberId: string,
        onEvent: (event: { payload: P; createdAt: number }) => void,
    ) => () => void;
    /** The change the event makes to the character, or null when it was already applied. */
    apply: (save: RawCharacter, payload: P) => CharacterUpdate | null;
    /** Replaces the event with its claimed version, so the relays stop serving it. */
    claim: (secret: Uint8Array, payload: P, createdAt: number) => Promise<unknown>;
    /** Logged when the claim cannot be published. */
    claimError: string;
}

/**
 * Receives the events of one kind addressed to the active character: events sent while offline
 * are read on connect, new ones arrive live. Each is applied once (`onApplied` gets the change),
 * then claimed, also when it was already applied. `kind` and `onApplied` should be stable.
 */
export function useAddressedInbox<P extends AddressedPayload>(
    code: string | null,
    memberId: string,
    kind: AddressedEventKind<P>,
    onApplied: (payload: P, change: CharacterUpdate) => void,
) {
    const { updateCharacter } = useCharacter();

    useEffect(() => {
        if (!code || !memberId) {
            return;
        }
        return subscribeWithGroupSecret(code, (secret, isActive) =>
            kind.subscribe(secret, memberId, ({ payload, createdAt }) => {
                if (!isActive() || payload.to !== memberId) {
                    return;
                }
                let change: CharacterUpdate | null = null;
                updateCharacter(prev => {
                    // The active character may have changed since the event was read.
                    change = prev.memberId === payload.to ? kind.apply(prev, payload) : null;
                    return change ?? {};
                });
                const applied = change as CharacterUpdate | null;
                if (applied) {
                    onApplied(payload, applied);
                }
                void kind
                    .claim(secret, payload, createdAt)
                    .catch(error => console.error(kind.claimError, error));
            }),
        );
    }, [code, memberId, kind, onApplied, updateCharacter]);
}
