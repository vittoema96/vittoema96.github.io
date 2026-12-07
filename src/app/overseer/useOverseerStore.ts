import { create } from 'zustand';
import type { GroupLocal } from '@/features/party/groupSync.ts';
import { newMemberId } from '@/features/party/groupSync.ts';
import {
    loadOverseer,
    MAX_OVERSEER_AP,
    saveOverseer,
    type OverseerProfile,
} from '@/features/overseer/overseerStorage.ts';

interface OverseerState extends OverseerProfile {
    /** Switches the app to the Overseer terminal. */
    open: () => void;
    /** Back to the character. The Overseer stays in its party. */
    exit: () => void;
    /** Joins the party `code` (null leaves it). */
    setPartyCode: (code: string | null) => void;
    saveGroupLocal: (next: GroupLocal) => void;
    adjustOverseerAP: (delta: number) => void;
}

const profileOf = (state: OverseerState): OverseerProfile => ({
    active: state.active,
    partyCode: state.partyCode,
    memberId: state.memberId,
    groupPA: state.groupPA,
    overseerAP: state.overseerAP,
});

/** The Overseer profile of this device, written back to storage on every change. */
export const useOverseerStore = create<OverseerState>()(set => ({
    ...loadOverseer(),

    open: () => set(state => ({ active: true, memberId: state.memberId || newMemberId() })),
    exit: () => set({ active: false }),
    setPartyCode: code =>
        set(state => ({
            partyCode: code,
            memberId: state.memberId || newMemberId(),
            groupPA: code ? { code, myPA: 0, ap: null, pending: false } : null,
        })),
    saveGroupLocal: next => set({ groupPA: next }),
    adjustOverseerAP: delta =>
        set(state => ({
            overseerAP: Math.max(0, Math.min(MAX_OVERSEER_AP, state.overseerAP + delta)),
        })),
}));

useOverseerStore.subscribe(state => saveOverseer(profileOf(state)));
