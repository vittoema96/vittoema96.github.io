import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isType, getItemDefinition } from '@/features/item/utils.ts';

const perkBarbarian: PerkImplementation = {
    id: 'perkBarbarian',
    getLocationDRBonus: (_, special, items) => {
        const isWearingPowerArmor = items.some(item => {
            if (!item.equipped) {
                return false;
            }
            const data = getItemDefinition(item);
            return isType(data, 'apparel') && data.CATEGORY === 'powerArmor'; // TODO fix it when powerArmor is implemented
        });
        let bonus = 0;
        if (!isWearingPowerArmor) {
            if (special.strength >= 7) {
                bonus += 1;
            }
            if (special.strength >= 9) {
                bonus += 1;
            }
            if (special.strength >= 11) {
                bonus += 1;
            }
        }
        // Errata (Corebook, Q1 2025): energy DR increases at the same rate as physical DR.
        if (bonus) {
            return { physical: bonus, energy: bonus };
        }
        return {};
    },
};

export default perkBarbarian;
