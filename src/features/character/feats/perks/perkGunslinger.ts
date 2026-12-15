import { isCloseCombat } from '@/features/item/utils.ts';
import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkGunslinger: PerkImplementation = {
    id: 'perkGunslinger',
    getDamageRatingBonus: ({ rank }, _character, _item, itemData) =>
        !isCloseCombat(itemData.CATEGORY) &&
        !itemData.QUALITIES.includes('qualityTwoHanded') &&
        Number(itemData.FIRE_RATE) <= 2
            ? rank
            : 0,
    getWeaponItemEffects: (_, itemData) =>
        !isCloseCombat(itemData.CATEGORY) &&
        !itemData.QUALITIES.includes('qualityTwoHanded') &&
        Number(itemData.FIRE_RATE) <= 2
            ? ['rerollHitLocation:true']
            : [],
};

export default perkGunslinger;
