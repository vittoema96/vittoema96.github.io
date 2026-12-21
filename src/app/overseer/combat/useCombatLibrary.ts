import { create } from 'zustand';
import {
    COMBAT_LIBRARY_KEY,
    loadCombatLibrary,
    MAX_ARSENAL,
    MAX_PRESETS,
    saveCombatLibrary,
    type CombatLibrary,
} from '@/features/overseer/combatLibrary.ts';
import {
    isSameArsenalWeapon,
    type CustomNpcWeapon,
    type NpcPreset,
} from '@/features/overseer/npc.ts';

interface CombatLibraryState extends CombatLibrary {
    /** Adds the preset, or replaces the one with its id. */
    savePreset: (preset: NpcPreset) => void;
    deletePreset: (id: string) => void;
    /** Adds a database weapon; false when the arsenal already has it with these mods, or is full. */
    addWeapon: (weaponId: string, mods: string[]) => boolean;
    /** Changes the mods of a database weapon; false when that would make it a copy of another row. */
    setWeaponMods: (key: string, mods: string[]) => boolean;
    addCustomWeapon: (custom: CustomNpcWeapon) => void;
    /** Replaces a custom weapon of the arsenal. */
    updateCustomWeapon: (key: string, custom: CustomNpcWeapon) => void;
    removeWeapon: (key: string) => void;
    setLastPresetId: (id: string) => void;
}

export const newLibraryId = () =>
    `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** NPC presets and enemy weapons of this device, written back to storage on every change. */
export const useCombatLibrary = create<CombatLibraryState>()((set, get) => ({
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
    addWeapon: (weaponId, mods) => {
        const { arsenal } = get();
        if (
            arsenal.length >= MAX_ARSENAL ||
            arsenal.some(entry => isSameArsenalWeapon(entry, weaponId, mods))
        ) {
            return false;
        }
        set({ arsenal: [...arsenal, { key: newLibraryId(), weaponId, mods }] });
        return true;
    },
    setWeaponMods: (key, mods) => {
        const { arsenal } = get();
        const current = arsenal.find(entry => entry.key === key);
        if (!current || !('weaponId' in current)) {
            return false;
        }
        const weaponId = current.weaponId;
        if (arsenal.some(e => e.key !== key && isSameArsenalWeapon(e, weaponId, mods))) {
            return false;
        }
        set({
            arsenal: arsenal.map(entry => (entry.key === key ? { key, weaponId, mods } : entry)),
        });
        return true;
    },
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
