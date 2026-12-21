import { createContext, ReactNode, useCallback, useContext, useMemo } from 'react';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import { useActiveCharacter, useSaveStore } from '@/app/character/useSaveStore.ts';
import type { RawCharacter } from '@/features/character/model/types.ts';

function useCharacterProviderValue() {
    const {
        activeSlot,
        setActiveSlot,
        slots,
        updateActiveCharacter: updateCharacter,
        deleteSlot,
        importSlot,
        resetActiveCharacter,
        quarantined,
        removeQuarantined,
        resetAll,
    } = useSaveStore();

    const rawCharacter = useActiveCharacter();
    const calculatedCharacter = useMemo(() => calculateCharacter(rawCharacter), [rawCharacter]);

    /**
     * Replenish current luck to max ("luck" value)
     */
    const replenishLuck = useCallback(() => {
        updateCharacter(prev => ({ currentLuck: calculateCharacter(prev).maxLuck }));
    }, [updateCharacter]);

    /**
     * Spend luck point (decrease current luck by 1)
     */
    const spendLuck = useCallback(() => {
        updateCharacter(prev => ({
            currentLuck: Math.max(0, calculateCharacter(prev).currentLuck - 1),
        }));
    }, [updateCharacter]);

    // Memoize context value to prevent unnecessary re-renders
    return useMemo(
        () => ({
            rawCharacter: rawCharacter,
            character: calculatedCharacter,
            updateCharacter,
            replenishLuck,
            spendLuck,
            setActiveSlot,
            activeSlot,
            slots,
            deleteSlot,
            importSlot,
            resetActiveCharacter,
            quarantined,
            removeQuarantined,
            resetAll,
            /** True for a sheet shown to the Overseer: changes are ignored. */
            readOnly: false as boolean,
        }),
        [
            rawCharacter,
            calculatedCharacter,
            updateCharacter,
            replenishLuck,
            spendLuck,
            setActiveSlot,
            activeSlot,
            slots,
            deleteSlot,
            importSlot,
            resetActiveCharacter,
            quarantined,
            removeQuarantined,
            resetAll,
        ],
    );
}

export type CharacterContextValue = ReturnType<typeof useCharacterProviderValue>;

const CharacterContext = createContext<CharacterContextValue | undefined>(undefined);

/** Convenience hook — throws if used outside a `CharacterProvider`. */
export const useCharacter = (): CharacterContextValue => {
    const context = useContext(CharacterContext);
    if (!context) {
        throw new Error('useCharacter must be used within a CharacterProvider');
    }
    return context;
};

export function CharacterProvider({ children }: Readonly<{ children: ReactNode }>) {
    const value = useCharacterProviderValue();
    return <CharacterContext.Provider value={value}>{children}</CharacterContext.Provider>;
}

const ignoreUpdate: CharacterContextValue['updateCharacter'] = () => {};
const ignoreAction = () => {};

/**
 * Shows another character (a party member's sheet, for the Overseer) with the normal tabs: every
 * change made through the context is ignored, so nothing is ever written to it or to the slots.
 * With `readOnly` false it is a scratch character (the Overseer's COMBAT tab): changes are still
 * ignored, but the controls stay, so item drafts (the mods of a new item) work.
 */
export function ReadOnlyCharacterProvider({
    save,
    readOnly = true,
    children,
}: Readonly<{ save: RawCharacter; readOnly?: boolean; children: ReactNode }>) {
    const outer = useCharacter();
    const character = useMemo(() => calculateCharacter(save), [save]);
    const value = useMemo<CharacterContextValue>(
        () => ({
            ...outer,
            rawCharacter: save,
            character,
            updateCharacter: ignoreUpdate,
            replenishLuck: ignoreAction,
            spendLuck: ignoreAction,
            readOnly,
        }),
        [outer, save, character, readOnly],
    );
    return <CharacterContext.Provider value={value}>{children}</CharacterContext.Provider>;
}
