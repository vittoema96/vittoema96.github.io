import { useMemo } from 'react';
import { create } from 'zustand';
import { RawCharacter } from '@/features/character/model/types.ts';
import { createCharacter, loadSave } from '@/features/character/save/parseSave.ts';
import { applyUpdate, type CharacterUpdate } from '@/features/character/save/applyUpdate.ts';
import * as repository from '@/features/character/save/slotRepository.ts';
import { MAX_SLOTS, type QuarantinedSave } from '@/features/character/save/slotRepository.ts';
import { isSlotIndex, withSlot } from '@/shared/utils/slots.ts';

interface SaveStoreState {
    activeSlot: number;
    slots: RawCharacter[];
    /** Stored data that could not be loaded, kept for export. */
    quarantined: QuarantinedSave[];

    /** Opens character `index`; a new position gets a new character, named `name` when given. */
    setActiveSlot: (index: number, name?: string) => void;
    /** Removes character `index`; removing the open one opens the one above (or a new one). */
    deleteSlot: (index: number) => void;
    /**
     * Loads `input` (any save version, raw object) as character `index`, replacing it or, at the
     * end of the list, adding it. Throws an Error if unusable.
     */
    importSlot: (index: number, input: unknown) => void;
    updateActiveCharacter: (
        update: CharacterUpdate | ((prev: RawCharacter) => CharacterUpdate),
    ) => void;
    resetActiveCharacter: () => void;
    removeQuarantined: (key: string) => void;
    /** Removes every app key from storage and starts from a default character. */
    resetAll: () => void;
    /** Re-reads storage (after an external change, and in tests). */
    reload: () => void;
}

/** Whether `index` names a character, or the end of the list while there is room. */
const canUse = (slots: RawCharacter[], index: number) => isSlotIndex(slots, index, MAX_SLOTS);

/**
 * The characters, a plain list (`slots`) with the open one's position. Hydrated from storage
 * when created; every change of slots or active slot is
 * written back through the repository (uids stripped). All loading goes through parseSave and
 * every change through applyUpdate.
 */
export const useSaveStore = create<SaveStoreState>()(set => ({
    ...repository.loadSlots(),

    setActiveSlot: (index, name) => {
        set(state => {
            if (!canUse(state.slots, index)) {
                return {};
            }
            return {
                activeSlot: index,
                slots: state.slots[index]
                    ? state.slots
                    : withSlot(state.slots, index, { ...createCharacter(), ...(name && { name }) }),
            };
        });
    },

    deleteSlot: index => {
        set(state => {
            if (!state.slots[index]) {
                return {};
            }
            const slots = state.slots.filter((_, i) => i !== index);
            if (slots.length === 0) {
                return { slots: [createCharacter()], activeSlot: 0 };
            }
            // Below the deleted one, the open character moves up; the deleted one itself gives
            // way to the one above it (the new first one when it was the first)
            const activeSlot =
                index < state.activeSlot || (index === state.activeSlot && index > 0)
                    ? state.activeSlot - 1
                    : state.activeSlot;
            return { slots, activeSlot };
        });
    },

    importSlot: (index, input) => {
        // The list may have filled up since the row was shown
        if (!canUse(useSaveStore.getState().slots, index)) {
            throw new Error(`There is no room for another character (at most ${MAX_SLOTS}).`);
        }
        const save = loadSave(input);
        set(state => ({ slots: withSlot(state.slots, index, save) }));
    },

    updateActiveCharacter: update => {
        set(state => {
            const current = state.slots[state.activeSlot] ?? createCharacter();
            const next = applyUpdate(
                current,
                typeof update === 'function' ? update(current) : update,
            );
            return { slots: withSlot(state.slots, state.activeSlot, next) };
        });
    },

    resetActiveCharacter: () => {
        set(state => ({ slots: withSlot(state.slots, state.activeSlot, createCharacter()) }));
    },

    removeQuarantined: key => {
        repository.removeQuarantined(key);
        set({ quarantined: repository.listQuarantined() });
        // Write now: the slot the entry came from is no longer written back, so the unreadable
        // data leaves the main entry too and does not come back at the next start.
        const { activeSlot, slots } = useSaveStore.getState();
        try {
            repository.saveSlots(activeSlot, slots);
        } catch (error) {
            console.error('Could not write the saved characters:', error);
        }
    },

    resetAll: () => {
        repository.clearAll();
        set(repository.loadSlots());
    },

    reload: () => {
        set(repository.loadSlots());
    },
}));

/** True while the store takes in what another tab wrote: nothing is written back. */
let syncing = false;

/**
 * Takes in the characters another tab of the app wrote, so this tab never overwrites them with
 * an older copy. This tab keeps its own open character (found again if the list changed).
 */
export function syncSavesFromStorage() {
    const loaded = repository.loadSlots();
    syncing = true;
    try {
        useSaveStore.setState(state => ({
            ...loaded,
            activeSlot: repository.findCharacter(
                loaded.slots,
                state.slots[state.activeSlot],
                state.activeSlot,
            ),
        }));
    } finally {
        syncing = false;
    }
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', event => {
        if (
            event.storageArea === localStorage &&
            (event.key === repository.SAVES_KEY || event.key === null)
        ) {
            syncSavesFromStorage();
        }
    });
}

useSaveStore.subscribe((state, prev) => {
    if (syncing || (state.slots === prev.slots && state.activeSlot === prev.activeSlot)) {
        return;
    }
    try {
        repository.saveSlots(state.activeSlot, state.slots);
    } catch (error) {
        console.error('Could not write the saved characters:', error);
    }
});

// Select the slot itself (stable reference) and memoise the fallback. Creating a new default on every
// read makes the selector unstable for empty slots, which loops React forever.
export const useActiveCharacter = (): RawCharacter => {
    const slot = useSaveStore(state => state.slots[state.activeSlot]);
    return useMemo(() => slot ?? createCharacter(), [slot]);
};
