import { useMemo } from 'react';
import { create } from 'zustand';
import { RawCharacter } from '@/features/character/model/types.ts';
import { createCharacter, loadSave } from '@/features/character/save/parseSave.ts';
import { applyUpdate, type CharacterUpdate } from '@/features/character/save/applyUpdate.ts';
import * as repository from '@/features/character/save/slotRepository.ts';
import { MAX_SLOTS, type QuarantinedSave } from '@/features/character/save/slotRepository.ts';

export { MAX_SLOTS };

interface SaveStoreState {
    activeSlot: number;
    slots: (RawCharacter | null)[];
    /** Stored data that could not be loaded, kept for export. */
    quarantined: QuarantinedSave[];

    setActiveSlot: (index: number) => void;
    deleteSlot: (index: number) => void;
    /** Loads `input` (any save version, raw object) into a slot. Throws an Error if unusable. */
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

const withSlot = (slots: (RawCharacter | null)[], index: number, value: RawCharacter | null) => {
    const next = [...slots];
    next[index] = value;
    return next;
};

/**
 * Character slots. Hydrated from storage when created; every change of slots or active slot is
 * written back through the repository (uids stripped). All loading goes through parseSave and
 * every change through applyUpdate.
 */
export const useSaveStore = create<SaveStoreState>()(set => ({
    ...repository.loadSlots(),

    setActiveSlot: index => {
        if (index < 0 || index >= MAX_SLOTS) {
            return;
        }
        set(state => ({
            activeSlot: index,
            slots: state.slots[index]
                ? state.slots
                : withSlot(state.slots, index, createCharacter()),
        }));
    },

    deleteSlot: index => {
        if (index < 0 || index >= MAX_SLOTS) {
            return;
        }
        set(state => ({
            slots: withSlot(
                state.slots,
                index,
                index === state.activeSlot ? createCharacter() : null,
            ),
        }));
    },

    importSlot: (index, input) => {
        if (index < 0 || index >= MAX_SLOTS) {
            return;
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

useSaveStore.subscribe((state, prev) => {
    if (state.slots === prev.slots && state.activeSlot === prev.activeSlot) {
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
