import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isWearingPowerArmor } from '@/features/item/powerArmor.ts';

const perkBarbarian: PerkImplementation = {
    id: 'perkBarbarian',
    getLocationDRBonus: (_, special, items) => {
        let bonus = 0;
        if (!isWearingPowerArmor(items)) {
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
