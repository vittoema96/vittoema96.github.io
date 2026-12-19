import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isWearingPowerArmor } from '@/features/item/powerArmor.ts';

const perkMisterSandman: PerkImplementation = {
    id: 'perkMisterSandman',
    getDamageRatingBonus: (_, character, _item, itemData, isSneakAttack) => {
        const hasSuppressor = itemData.QUALITIES.includes('qualitySuppressed');
        if (isSneakAttack && hasSuppressor && !isWearingPowerArmor(character.items)) {
            return 2;
        }
        return 0;
    },
};

export default perkMisterSandman;
