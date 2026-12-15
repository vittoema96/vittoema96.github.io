import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { getItemDefinition } from '@/features/item/utils.ts';
import { isWornArmor } from '@/features/item/apparel.ts';

const perkIronclad: PerkImplementation = {
    id: 'perkIronclad',
    getLocationDRBonus: ({ rank }, _special, items) => {
        // "While wearing armor (except Power Armor)": clothing, outfits and backpacks do not count
        const isWearingArmor = items.some(i =>
            isWornArmor(i.equipped ? getItemDefinition(i) : undefined, i.equipped),
        );
        if (isWearingArmor) {
            return {
                physical: rank,
                energy: rank,
            };
        }
        return {};
    },
};

export default perkIronclad;
