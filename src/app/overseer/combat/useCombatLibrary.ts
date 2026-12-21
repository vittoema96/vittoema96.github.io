import { create } from 'zustand';
import {
    COMBAT_LIBRARY_KEY,
    loadCombatLibrary,
    MAX_ARSENAL,
    MAX_PRESETS,
    saveCombatLibrary,
    type CombatLibrary,
} from '@/features/overseer/combatLibrary.ts';
import type { CustomNpcWeapon, NpcPreset } from '@/features/overseer/npc.ts';

interface CombatLibraryState extends CombatLibrary {
    /** Adds the preset, or replaces the one with its id. */
    savePreset: (preset: NpcPreset) => void;
    deletePreset: (id: string) => void;
    addWeapon: (weaponId: string) => void;
    addCustomWeapon: (custom: CustomNpcWeapon) => void;
    /** Replaces a custom weapon of the arsenal. */
    updateCustomWeapon: (key: string, custom: CustomNpcWeapon) => void;
    removeWeapon: (key: string) => void;
    setLastPresetId: (id: string) => void;
}

export const newLibraryId = () =>
    `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** NPC presets and enemy weapons of this device, written back to storage on every change. */
export const useCombatLibrary = create<CombatLibraryState>()(set => ({
    ...loadCombatLibrary(),

    savePreset: preset =>
        set(state => {
            const index = state.presets.findIndex(p => p.id === preset.id);
            if (index === -1) {
                return state.presets.length < MAX_PRESETS
                    ? { presets: [...state.presets, preset] }
                    : {};
            }
            const presets = [...state.presets];
            presets[index] = preset;
            return { presets };
        }),
    deletePreset: id =>
        set(state => ({
            presets: state.presets.filter(p => p.id !== id),
            lastPresetId: state.lastPresetId === id ? '' : state.lastPresetId,
        })),
    addWeapon: weaponId =>
        set(state =>
            state.arsenal.length < MAX_ARSENAL
                ? { arsenal: [...state.arsenal, { key: newLibraryId(), weaponId }] }
                : {},
        ),
    addCustomWeapon: custom =>
        set(state =>
            state.arsenal.length < MAX_ARSENAL
                ? { arsenal: [...state.arsenal, { key: newLibraryId(), custom }] }
                : {},
        ),
    updateCustomWeapon: (key, custom) =>
        set(state => ({
            arsenal: state.arsenal.map(entry =>
                entry.key === key && 'custom' in entry ? { key, custom } : entry,
            ),
        })),
    removeWeapon: key => set(state => ({ arsenal: state.arsenal.filter(e => e.key !== key) })),
    setLastPresetId: id => set({ lastPresetId: id }),
}));

/** True while the store takes in what another tab wrote: nothing is written back. */
let syncing = false;

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', event => {
        if (
            event.storageArea === localStorage &&
            (event.key === COMBAT_LIBRARY_KEY || event.key === null)
        ) {
            syncing = true;
            try {
                useCombatLibrary.setState(loadCombatLibrary());
            } finally {
                syncing = false;
            }
        }
    });
}

useCombatLibrary.subscribe(state => {
    if (!syncing) {
        saveCombatLibrary({
            presets: state.presets,
            arsenal: state.arsenal,
            lastPresetId: state.lastPresetId,
        });
    }
});
