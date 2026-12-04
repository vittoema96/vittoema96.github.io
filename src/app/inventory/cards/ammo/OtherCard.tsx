import BaseCard from '@/app/inventory/cards/BaseCard.tsx';
import OtherContent from '@/app/inventory/cards/ammo/OtherContent.tsx';
import { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { allItems } from '@/data';

import { isType } from '@/features/item/utils.ts';
import { useInventoryActions } from '@/app/inventory/useInventoryActions.ts';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { getRareBookPerk } from '@/features/character/save/inventoryOps.ts';

/**
 * Other/Ammo card component
 * Handles both database items (ammo, misc) and custom items
 */
interface OtherCardProps {
    characterItem: CharacterItem | CustomItem;
}

function OtherCard({ characterItem }: Readonly<OtherCardProps>) {
    const { readRareBook } = useInventoryActions();
    const { character } = useCharacter();

    if("id" in characterItem){
        const itemData = allItems[characterItem.id]
        if (!isType(itemData, 'ammo') && !isType(itemData, 'other')) {
            console.error(`Ammo/Other item data not found for ID: ${characterItem.id}`);
            return null;
        }
    }

    // Rare books are read: the copy is used up and its rare perk unlocked (once is enough)
    const rarePerk = "id" in characterItem ? getRareBookPerk(characterItem.id) : undefined;
    const alreadyUnlocked = rarePerk !== undefined && character.unlockedRarePerks.includes(rarePerk);
    const action = rarePerk && "id" in characterItem
        ? {
            icon: 'read',
            onClick: () => readRareBook(characterItem),
            isChecked: () => !alreadyUnlocked,
            isDisabled: () => alreadyUnlocked,
        }
        : undefined;

    return (
        <BaseCard
            action={action}
            characterItem={characterItem}
            contentRenderer={OtherContent}
            className="ammo-card"
        />
    );
}

export default OtherCard
