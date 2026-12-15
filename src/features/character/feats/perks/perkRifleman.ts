import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

// TODO should we check fire rate AFTER applying fire rate bonus?
const perkRifleman: PerkImplementation = {
    id: 'perkRifleman',
    getDamageRatingBonus: ({ rank }, _character, _item, itemData) =>
        itemData.CATEGORY === 'bigGuns' ||
        isCloseCombat(itemData.CATEGORY) ||
        !itemData.QUALITIES.includes('qualityTwoHanded') ||
        Number(itemData.FIRE_RATE) > 2
            ? 0
            : rank,
    getWeaponItemEffects: ({ rank }, itemData) => {
        if (
            itemData.CATEGORY === 'bigGuns' ||
            isCloseCombat(itemData.CATEGORY) ||
            !itemData.QUALITIES.includes('qualityTwoHanded') ||
            Number(itemData.FIRE_RATE) > 2
        ) {
            return [];
        }
        return rank >= 2 ? ['effectAdd:effectPiercing:1'] : [];
    },
};

export default perkRifleman;
