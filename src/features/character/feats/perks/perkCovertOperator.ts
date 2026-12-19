import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isWearingPowerArmor } from '@/features/item/powerArmor.ts';

const perkCovertOperator: PerkImplementation = {
    id: 'perkCovertOperator',
    getDamageRatingBonus: (_, character, _item, itemData, isSneakAttack) => {
        const wearingPowerArmor = isWearingPowerArmor(character.items);
        return isSneakAttack &&
            ['smallGuns', 'energyWeapons'].includes(itemData.CATEGORY) &&
            !wearingPowerArmor
            ? 2
            : 0;
    },
};

export default perkCovertOperator;
