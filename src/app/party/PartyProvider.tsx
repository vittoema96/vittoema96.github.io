import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import {
    adjustPool,
    formatPartyCode,
    generatePartyCode,
    INITIAL_PARTY_POOL,
    isValidPartyCode,
    MAX_PARTY_AP,
    type PartyPool,
} from '@/features/party/partyPool.ts';
import { newMemberId, type GroupLocal } from '@/features/party/groupSync.ts';
import { dequeueLeave, flushPendingLeaves } from '@/features/party/groupLeaves.ts';
import { useGroup, type GroupSyncStatus, type RosterMember } from '@/app/party/useGroup.ts';
import { getGroupApMaxBonus } from '@/features/character/feats/rules.ts';
import { useItemTransfers, type SendItem } from '@/app/party/useItemTransfers.ts';
import { useMapReveals } from '@/app/party/useMapReveals.ts';
import { sendSheet, useSheetPublisher } from '@/app/party/useSheetPublisher.ts';
import { useSaveStore } from '@/app/character/useSaveStore.ts';

type PartyContextValue = {
    code: string | null;
    /** True when the active character is connected to a group. */
    inParty: boolean;
    /** Sync state of the group PA (synced / pending / offline). */
    groupStatus: GroupSyncStatus;
    members: RosterMember[];
    pool: PartyPool;
    /** Most PA the pool can hold (raised by Inspirational, also other members'). */
    maxGroupAP: number;
    adjust: (key: 'groupAP', delta: number) => void;
    create: () => void;
    join: (rawCode: string) => boolean;
    leave: () => void;
    /** Takes items out of the inventory and sends them to another member. */
    sendItem: SendItem;
};

const PartyContext = createContext<PartyContextValue | null>(null);

/**
 * Connects the active character to its group. The code and member id are saved on the character,
 * so each character can belong to a different group and reconnects automatically on reload.
 * Outside a group, PA are kept only on the character.
 */
export function PartyProvider({ children }: Readonly<{ children: ReactNode }>) {
    const { character, rawCharacter, updateCharacter } = useCharacter();
    const code = rawCharacter.partyCode ?? null;

    const self = {
        memberId: rawCharacter.memberId ?? '',
        name: character.name ?? '',
        origin: character.origin?.id ?? '',
        level: character.level,
        apMaxBonus: getGroupApMaxBonus(character.perks, character.traits, character.origin),
    };

    const saveLocal = useCallback(
        (next: GroupLocal) => updateCharacter({ groupPA: next }),
        [updateCharacter],
    );
    const group = useGroup({
        code,
        self,
        local: rawCharacter.groupPA ?? null,
        saveLocal,
    });
    const { adjust: adjustGroup, leave: leaveGroup } = group;
    const { sendItem } = useItemTransfers(code, self.memberId, self.name);
    useMapReveals(code, self.memberId);
    useSheetPublisher(code, rawCharacter.memberId, rawCharacter);

    // Characters of this device in a group but not active (several players on one device, or a
    // character switched before its sheet went out) publish their sheet once when the app opens.
    useEffect(() => {
        const { slots, activeSlot } = useSaveStore.getState();
        slots.forEach((slot, index) => {
            if (index !== activeSlot && slot?.partyCode && slot.memberId) {
                void sendSheet({ code: slot.partyCode, memberId: slot.memberId, save: slot });
            }
        });
    }, []);

    // Retry leaves that could not be sent earlier, when the app starts and comes back online.
    useEffect(() => {
        void flushPendingLeaves();
        const retry = () => void flushPendingLeaves();
        window.addEventListener('online', retry);
        return () => window.removeEventListener('online', retry);
    }, []);

    const joinGroup = useCallback(
        (next: string) => {
            const memberId = rawCharacter.memberId || newMemberId();
            dequeueLeave(next, memberId); // rejoining cancels an unsent leave for this group
            updateCharacter({
                partyCode: next,
                memberId,
                groupPA: { code: next, myPA: 0, ap: null, pending: false },
            });
        },
        [rawCharacter.memberId, updateCharacter],
    );

    const create = useCallback(() => joinGroup(generatePartyCode()), [joinGroup]);

    const join = useCallback(
        (rawCode: string) => {
            if (!isValidPartyCode(rawCode)) {
                return false;
            }
            joinGroup(formatPartyCode(rawCode));
            return true;
        },
        [joinGroup],
    );

    const leave = useCallback(() => {
        leaveGroup();
        updateCharacter({ partyCode: null });
    }, [leaveGroup, updateCharacter]);

    const inParty = code !== null;
    const localGroupAP = rawCharacter.localGroupAP ?? 0;
    const localMaxAP = MAX_PARTY_AP + self.apMaxBonus;
    const maxGroupAP = inParty ? group.maxAP : localMaxAP;
    const shownGroupAP = inParty ? group.playerAP : Math.min(localGroupAP, localMaxAP);

    const adjust = useCallback(
        (_key: 'groupAP', delta: number) => {
            if (inParty) {
                adjustGroup(delta);
                return;
            }
            updateCharacter(prev => ({
                localGroupAP: adjustPool(
                    { groupAP: prev.localGroupAP ?? 0, overseerAP: INITIAL_PARTY_POOL.overseerAP },
                    'groupAP',
                    delta,
                    localMaxAP,
                ).groupAP,
            }));
        },
        [inParty, adjustGroup, updateCharacter, localMaxAP],
    );

    const value = useMemo(
        () => ({
            code,
            inParty,
            groupStatus: group.status,
            members: group.members,
            pool: { groupAP: shownGroupAP, overseerAP: INITIAL_PARTY_POOL.overseerAP },
            maxGroupAP,
            adjust,
            create,
            join,
            leave,
            sendItem,
        }),
        [
            code,
            inParty,
            group.status,
            group.members,
            shownGroupAP,
            maxGroupAP,
            adjust,
            create,
            join,
            leave,
            sendItem,
        ],
    );

    return <PartyContext.Provider value={value}>{children}</PartyContext.Provider>;
}

/** The party, or null outside PartyProvider (popups rendered without the app, as in tests). */
export function useOptionalParty(): PartyContextValue | null {
    return useContext(PartyContext);
}

export function useParty(): PartyContextValue {
    const value = useContext(PartyContext);
    if (!value) {
        throw new Error('useParty must be used inside PartyProvider');
    }
    return value;
}
