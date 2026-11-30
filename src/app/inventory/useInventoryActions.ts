import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { Side } from '@/features/item/types.ts';
import { useTranslation } from 'react-i18next';
import { allItems } from '@/data';
import { isType, isUnacquirable } from '@/features/item/utils.ts';
import { canEquipApparel } from '@/features/character/calculations/equipment.ts';
import { equipItem as equipStack, unequipItem } from '@/features/character/save/inventoryOps.ts';

/**
 * Custom hook for inventory actions (sell, delete, equip, use, etc.)
 * @returns {Object} Inventory action functions
 */
export const useInventoryActions = () => {
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();
    const { showAlert, showChoice, showTradeItemPopup, showDeleteItemPopup } = usePopup();

    const sellItem = (characterItem: CharacterItem | CustomItem) => {
        // Validate if item can be sold
        if ('id' in characterItem && isUnacquirable(characterItem.id)) {
            showAlert(t('cannotSellItem'));
            return;
        }
        showTradeItemPopup({ characterItem: characterItem });
    };

    const deleteItem = (characterItem: CharacterItem | CustomItem) => {
        // Validate if item can be deleted
        if ('id' in characterItem && isUnacquirable(characterItem.id)) {
            showAlert(t('cannotDeleteItem'));
            return;
        }

        showDeleteItemPopup({ characterItem });
    };

    const equipItem = (characterItem: CharacterItem) => {
        const { uid } = characterItem;
        if (!uid) {
            return;
        }
        if (characterItem.equipped) {
            // Intrinsic robot parts cannot be unequipped: the operation ignores them.
            updateCharacter(prev => unequipItem(prev, uid));
            return;
        }

        const itemData = allItems[characterItem.id];
        if (
            !canEquipApparel(itemData, {
                origin: character.origin,
                perks: character.perks,
                traits: character.traits,
            })
        ) {
            return;
        }
        const equip = (side?: Side) =>
            updateCharacter(prev => equipStack(prev, uid, side));

        if (
            isType(itemData, 'apparel') &&
            (itemData.LOCATIONS_COVERED.includes('arm') ||
                itemData.LOCATIONS_COVERED.includes('leg'))
        ) {
            showChoice(t('equipSide'), ['left', 'right'], side => equip(side));
        } else {
            equip();
        }
    };

    const consumeItem = (characterItem: CharacterItem) => {
        // TODO: Implement use logic for consumables
        console.log('Use item:', characterItem.id);
        showAlert(t('useFunctionalityComingSoon'));
    };

    return {
        sellItem,
        deleteItem,
        equipItem,
        consumeItem,
    };
};
