import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';
import { getItemDefinition } from '@/features/item/utils.ts';
import { isWornArmor } from '@/features/item/apparel.ts';

const perkIronclad: PerkImplementation = {
    id: 'perkIronclad',
    getLocationDRBonus: (_, items, perks) => {
        // "While wearing armor (except Power Armor)": clothing, outfits and backpacks do not count
        const isWearingArmor = items.some(i =>
            isWornArmor(i.equipped ? getItemDefinition(i) : undefined, i.equipped),
        );
        if (isWearingArmor) {
            const level = perkRank(perks, 'perkIronclad');
            return {
                physical: level,
                energy: level,
            };
        }
        return {};
    },
};

export default perkIronclad;
