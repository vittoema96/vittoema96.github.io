import { create } from 'zustand';
import type { GroupLocal } from '@/features/party/groupSync.ts';
import { newMemberId } from '@/features/party/groupSync.ts';
import {
    EMPTY_GM_SLOT,
    loadGmStorage,
    MAX_GM_SLOTS,
    MAX_OVERSEER_AP,
    saveGmStorage,
    type GmSlot,
    type GmStorage,
} from '@/features/overseer/overseerStorage.ts';

interface OverseerState extends GmStorage {
    /** Opens GM slot `index`; an empty slot becomes a new GM context. */
    openGm: (index: number) => void;
    /** Back to a character. The GM stays in its party. */
    exitGm: () => void;
    /** Empties a GM slot. The caller announces the leave first. */
    deleteGm: (index: number) => void;
    /** Joins the party `code` in the open slot (null leaves it). */
    setPartyCode: (code: string | null) => void;
    saveGroupLocal: (next: GroupLocal) => void;
    adjustOverseerAP: (delta: number) => void;
}

/** Applies `change` to the open GM slot; nothing changes while no GM slot is open. */
function withOpenSlot(state: GmStorage, change: (slot: GmSlot) => GmSlot): Partial<GmStorage> {
    const index = state.activeGm;
    const current = index === null ? undefined : state.slots[index];
    if (index === null || !current) {
        return {};
    }
    const slots = [...state.slots];
    slots[index] = change(current);
    return { slots };
}

/** The GM slots of this device, written back to storage on every change. */
export const useOverseerStore = create<OverseerState>()(set => ({
    ...loadGmStorage(),

    openGm: index =>
        set(state => {
            if (index < 0 || index >= MAX_GM_SLOTS) {
                return {};
            }
            const slots = [...state.slots];
            slots[index] ??= {
                partyCode: null,
                memberId: newMemberId(),
                groupPA: null,
                overseerAP: 0,
            };
            return { slots, activeGm: index };
        }),
    exitGm: () => set({ activeGm: null }),
    deleteGm: index =>
        set(state => {
            if (index < 0 || index >= MAX_GM_SLOTS) {
                return {};
            }
            const slots = [...state.slots];
            slots[index] = null;
            return { slots, activeGm: state.activeGm === index ? null : state.activeGm };
        }),
    setPartyCode: code =>
        set(state =>
            withOpenSlot(state, slot => ({
                ...slot,
                partyCode: code,
                memberId: slot.memberId || newMemberId(),
                groupPA: code ? { code, myPA: 0, ap: null, pending: false } : null,
            })),
        ),
    saveGroupLocal: next => set(state => withOpenSlot(state, slot => ({ ...slot, groupPA: next }))),
    adjustOverseerAP: delta =>
        set(state =>
            withOpenSlot(state, slot => ({
                ...slot,
                overseerAP: Math.max(0, Math.min(MAX_OVERSEER_AP, slot.overseerAP + delta)),
            })),
        ),
}));

useOverseerStore.subscribe(state =>
    saveGmStorage({ activeGm: state.activeGm, slots: state.slots }),
);

/** The open GM slot, or EMPTY_GM_SLOT while a character is open. Stable between changes. */
export const useOpenGm = (): GmSlot =>
    useOverseerStore(state =>
        state.activeGm === null ? EMPTY_GM_SLOT : (state.slots[state.activeGm] ?? EMPTY_GM_SLOT),
    );
