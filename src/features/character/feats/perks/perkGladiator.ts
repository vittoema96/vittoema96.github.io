import type { PerkImplementation } from '@/features/character/feats/types.ts';

export const perkGladiator: PerkImplementation = {
    id: 'perkGladiator',
    getDamageRatingBonus: ({ rank }, _character, _item, itemData) => {
        if (
            itemData.CATEGORY === 'meleeWeapons' &&
            !itemData.QUALITIES.includes('qualityTwoHanded')
        ) {
            return rank;
        }
        return 0;
    },
};

export default perkGladiator;
