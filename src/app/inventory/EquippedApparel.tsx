import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { CharacterItem } from '@/features/character/model/types.ts';
import { GenericBodyPart } from '@/features/item/types.ts';
import { mapItemLocations } from '@/features/item/apparel.ts';

import { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import { allItems } from '@/data';

import { isType } from '@/features/item/utils.ts';
import './EquippedApparel.css';

/**
 * Component to display equipped apparel items
 * Shows which items are currently equipped on each body part
 */
function EquippedApparel() {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const equippedItems = character.items.filter(item => item.equipped);

    // Group equipped items by body part
    const itemsByBodyPart: Partial<
        Record<GenericBodyPart, { item: CharacterItem; itemData: ApparelItem }[]>
    > = {};
    character.origin.bodyParts.forEach(part => {
        itemsByBodyPart[part] = [];
    });

    equippedItems.forEach(item => {
        const itemData = allItems[item.id];
        if (!isType(itemData, 'apparel')) {
            return;
        }

        const locations = mapItemLocations(itemData.LOCATIONS_COVERED, item.side);

        // Add item to each location it covers
        locations.forEach(loc => {
            if (itemsByBodyPart[loc]) {
                itemsByBodyPart[loc].push({ item, itemData });
            }
        });
    });

    // Only show if there are equipped items
    const hasEquippedItems = Object.values(itemsByBodyPart).some(items => items.length > 0);

    if (!hasEquippedItems) {
        return null;
    }

    return (
        <div className="equipped-apparel section-label">
            <div className="equipped-apparel__grid">
                {Array.from(character.origin.bodyParts, bodyPart => {
                    const items = itemsByBodyPart[bodyPart];
                    if (!items?.length) {
                        return null;
                    }

                    return (
                        <div key={bodyPart} className="equipped-apparel__slot">
                            <span className="equipped-apparel__slot-label">{t(bodyPart)}</span>
                            <div className="equipped-apparel__slot-items">
                                {items.map(({ item, itemData }) => {
                                    return (
                                        // TODO key should be thought about more
                                        <div
                                            key={`${itemData.ID}_${item.side}`}
                                            className="equipped-apparel__item"
                                        >
                                            {t(itemData.ID, { variation: t(item.side!) })}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default EquippedApparel;
