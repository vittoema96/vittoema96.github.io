import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkRefractor: PerkImplementation = {
    id: 'perkRefractor',
    getLocationDRBonus: ({ rank }) => ({
        energy: rank,
    }),
};

export default perkRefractor;
