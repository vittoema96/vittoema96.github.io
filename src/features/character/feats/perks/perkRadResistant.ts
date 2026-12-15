import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkRadResistant: PerkImplementation = {
    id: 'perkRadResistant',
    getLocationDRBonus: ({ rank }) => ({
        radiation: rank,
    }),
};

export default perkRadResistant;
