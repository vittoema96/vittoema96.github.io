import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { CharacterItem, CustomItem, RawCharacter } from '@/features/character/model/types.ts';
import { useCallback } from 'react';
import * as inventoryOps from '@/features/character/save/inventoryOps.ts';
import { getCurrencyUpdate, type CurrencyDelta } from '@/features/character/save/currency.ts';

/**
 * Inventory actions for components. Each one is a single atomic update: the inventory operation
 * and the currency change are applied together against the latest saved state.
 */
/** True when the saved character still has the stack `uid` (items or custom items). */
export function hasStack(save: RawCharacter, uid: string | undefined) {
    return (
        uid !== undefined &&
        (save.items.some(item => item.uid === uid) ||
            save.customItems.some(item => item.uid === uid))
    );
}

export const useItemManagement = () => {
    const { updateCharacter } = useCharacter();

    const addItem = useCallback(
        (itemToAdd: CharacterItem | CustomItem, cost?: CurrencyDelta) => {
            updateCharacter(prev => ({
                ...inventoryOps.addItem(prev, itemToAdd),
                ...getCurrencyUpdate(prev, cost, -1),
            }));
        },
        [updateCharacter],
    );

    /**
     * Removes from the stack and credits `price`. Returns false, changing nothing, when the
     * stack no longer exists (it was merged or removed while a popup was open).
     */
    const removeItem = useCallback(
        (item: CharacterItem | CustomItem, quantity: number, price?: CurrencyDelta) => {
            const { uid } = item;
            let removed = false;
            updateCharacter(prev => {
                removed = hasStack(prev, uid);
                return removed
                    ? {
                          ...inventoryOps.removeItem(prev, uid!, quantity),
                          ...getCurrencyUpdate(prev, price, 1),
                      }
                    : {};
            });
            return removed;
        },
        [updateCharacter],
    );

    const updateItemCustomName = useCallback(
        (item: CharacterItem | CustomItem, customName: string) => {
            const { uid } = item;
            if (!uid) {
                return;
            }
            updateCharacter(prev => inventoryOps.renameItem(prev, uid, customName));
        },
        [updateCharacter],
    );

    /** Replaces the content of a custom item or a custom weapon, apparel or aid. */
    const editCustomItem = useCallback(
        (item: CharacterItem | CustomItem, edit: inventoryOps.CustomStackEdit) => {
            const { uid } = item;
            if (!uid) {
                return;
            }
            updateCharacter(prev => inventoryOps.editCustomStack(prev, uid, edit) ?? {});
        },
        [updateCharacter],
    );

    return {
        addItem,
        removeItem,
        updateItemCustomName,
        editCustomItem,
    };
};
