import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkPyromaniac: PerkImplementation = {
    id: 'perkPyromaniac',
    getDamageRatingBonus: ({ rank }, _character, _item, itemData) =>
        itemData.TAGS.includes('fire') ? rank : 0,
};

export default perkPyromaniac;
