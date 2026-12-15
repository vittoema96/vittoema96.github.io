import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkToughness: PerkImplementation = {
    id: 'perkToughness',
    getLocationDRBonus: ({ rank }) => {
        return { physical: rank };
    },
};

export default perkToughness;
