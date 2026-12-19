import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isWearingPowerArmor } from '@/features/item/powerArmor.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

const perkNinja: PerkImplementation = {
    id: 'perkNinja',
    getDamageRatingBonus: (_, character, _item, itemData, isSneakAttack) => {
        const wearingPowerArmor = isWearingPowerArmor(character.items);
        return isSneakAttack && isCloseCombat(itemData.CATEGORY) && !wearingPowerArmor ? 2 : 0;
    },
};

export default perkNinja;
