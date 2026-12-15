import type { PerkImplementation } from '@/features/character/feats/types.ts';

export const perkLaserCommander: PerkImplementation = {
    id: 'perkLaserCommander',
    getDamageRatingBonus: ({ rank }, _character, _item, itemData) => {
        if (itemData.CATEGORY === 'energyWeapons') {
            return rank;
        }
        return 0;
    },
};

export default perkLaserCommander;
