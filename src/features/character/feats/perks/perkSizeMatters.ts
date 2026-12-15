import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkSizeMatters: PerkImplementation = {
    id: 'perkSizeMatters',
    getDamageRatingBonus: ({ rank }, _character, _item, itemData) =>
        itemData.CATEGORY === 'bigGuns' ? rank : 0,
};

export default perkSizeMatters;
