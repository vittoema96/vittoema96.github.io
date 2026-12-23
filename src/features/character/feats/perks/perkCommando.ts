import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

const perkCommando: PerkImplementation = {
    id: 'perkCommando',
    getDamageRatingBonus: ({ rank }, _character, _item, itemData) => {
        if (
            !isCloseCombat(itemData.CATEGORY) &&
            itemData.CATEGORY !== 'bigGuns' &&
            Number(itemData.FIRE_RATE) >= 3
        ) {
            return rank;
        }
        return 0;
    },
};

export default perkCommando;
