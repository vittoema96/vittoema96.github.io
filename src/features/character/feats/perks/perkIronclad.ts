import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';
import { isType, getItemDefinition } from '@/features/item/utils.ts';


const perkIronclad: PerkImplementation = {
    id: 'perkIronclad',
    getLocationDRBonus: (_ , items, perks) => {
        // TODO solo armor o apparel in generale?
        // A backpack is not armor: wearing one alone gives no bonus
        const isWearingArmor = items.some(i => {
            const data = i.equipped ? getItemDefinition(i) : undefined;
            return isType(data, 'apparel') && data.CATEGORY !== 'powerArmor' && data.CATEGORY !== 'backpack';
        });
        if(isWearingArmor){
            const level = perkRank(perks, 'perkIronclad')
            return {
                physical: level,
                energy: level
            }
        }
        return {}
    }
}

export default perkIronclad;
