import { create } from 'zustand';
import type { GroupLocal } from '@/features/party/groupSync.ts';
import { newMemberId } from '@/features/party/groupSync.ts';
import {
    EMPTY_GM_SLOT,
    GM_SLOTS_KEY,
    loadGmStorage,
    MAX_GM_SLOTS,
    MAX_OVERSEER_AP,
    saveGmStorage,
    type GmSlot,
    type GmStorage,
} from '@/features/overseer/overseerStorage.ts';
import { isSlotIndex, withSlot } from '@/shared/utils/slots.ts';

interface OverseerState extends GmStorage {
    /** Opens GM slot `index`; at the end of the list, adds a new GM context there. */
    openGm: (index: number) => void;
    /** Back to a character. The GM stays in its party. */
    exitGm: () => void;
    /** Removes a GM slot from the list. The caller announces the leave first. */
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
            if (!isSlotIndex(state.slots, index, MAX_GM_SLOTS)) {
                return {};
            }
            const slots = state.slots[index]
                ? state.slots
                : withSlot(state.slots, index, {
                      partyCode: null,
                      memberId: newMemberId(),
                      groupPA: null,
                      overseerAP: 0,
                  });
            return { slots, activeGm: index };
        }),
    exitGm: () => set({ activeGm: null }),
    deleteGm: index =>
        set(state => {
            if (!state.slots[index]) {
                return {};
            }
            const slots = state.slots.filter((_, i) => i !== index);
            let activeGm = state.activeGm;
            if (activeGm === index) {
                activeGm = null;
            } else if (activeGm !== null && index < activeGm) {
                activeGm--;
            }
            return { slots, activeGm };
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

/** True while the store takes in what another tab wrote: nothing is written back. */
let syncing = false;

/**
 * Takes in the GM slots another tab of the app wrote. This tab keeps its own open GM slot (found
 * again by member id), or closes it when the other tab deleted it.
 */
export function syncGmFromStorage() {
    const loaded = loadGmStorage();
    syncing = true;
    try {
        useOverseerStore.setState(state => {
            const { activeGm } = state;
            const open = activeGm === null ? undefined : state.slots[activeGm];
            let index = -1;
            if (open?.memberId) {
                index = loaded.slots.findIndex(slot => slot.memberId === open.memberId);
            } else if (open && activeGm !== null && activeGm < loaded.slots.length) {
                index = activeGm; // Older slot without a member id: same position
            }
            return { slots: loaded.slots, activeGm: index === -1 ? null : index };
        });
    } finally {
        syncing = false;
    }
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', event => {
        if (
            event.storageArea === localStorage &&
            (event.key === GM_SLOTS_KEY || event.key === null)
        ) {
            syncGmFromStorage();
        }
    });
}

useOverseerStore.subscribe(state => {
    if (!syncing) {
        saveGmStorage({ activeGm: state.activeGm, slots: state.slots });
    }
});

/** The open GM slot, or EMPTY_GM_SLOT while a character is open. Stable between changes. */
export const useOpenGm = (): GmSlot =>
    useOverseerStore(state =>
        state.activeGm === null ? EMPTY_GM_SLOT : (state.slots[state.activeGm] ?? EMPTY_GM_SLOT),
    );
