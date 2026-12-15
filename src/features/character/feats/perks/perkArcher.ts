import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkArcher: PerkImplementation = {
    id: 'perkArcher',
    getDamageRatingBonus: ({ rank }, _character, _item, itemData) =>
        itemData.CATEGORY === 'bows' ? rank : 0,
};

export default perkArcher;
