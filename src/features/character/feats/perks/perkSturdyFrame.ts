import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';
import { isWornArmor } from '@/features/item/apparel.ts';

const perkSturdyFrame: PerkImplementation = {
    id: 'perkSturdyFrame',
    // "Armor you are wearing, except Power Armor": unworn armor and clothing weigh the full amount
    getItemWeightMultiplier: (itemData, perks, _traits, equipped) => {
        if (!isWornArmor(itemData, equipped)) {
            return 1;
        }

        const rank = perkRank(perks, 'perkSturdyFrame');
        return 1 - rank * 0.25;
    },
};

export default perkSturdyFrame;
