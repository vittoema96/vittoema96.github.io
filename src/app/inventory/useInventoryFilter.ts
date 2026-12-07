import { useMemo } from 'react';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { ItemType } from '@/features/item/types.ts';
import { getItemDefinition } from '@/features/item/utils.ts';

/**
 * Custom hook for filtering and organizing inventory items
 */
export const useInventoryFilter = (itemType: ItemType) => {
    const { character } = useCharacter();

    return useMemo(() => {
        return character.items.filter(item => {
            // Filter by item type
            const itemData = getItemDefinition(item);
            return itemData?.TYPE === itemType;
        });
    }, [character, itemType]);
};
