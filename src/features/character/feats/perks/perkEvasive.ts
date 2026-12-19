import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isWearingPowerArmor } from '@/features/item/powerArmor.ts';

// Wanderers DLC "Evasive". The Corebook perk with the same Italian name is perkDodger.
const perkEvasive: PerkImplementation = {
    id: 'perkEvasive',
    getLocationDRBonus: (_, special, items, { isEncumbered }) => {
        if (isWearingPowerArmor(items) || isEncumbered || special.agility < 7) {
            return {};
        }
        const bonus = special.agility >= 11 ? 3 : special.agility >= 9 ? 2 : 1;
        return { physical: bonus, energy: bonus };
    },
};

export default perkEvasive;
