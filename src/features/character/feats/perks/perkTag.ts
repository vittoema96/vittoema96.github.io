import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkTag: PerkImplementation = {
    id: 'perkTag',
    getSpecialtyPointsBonus: ({ rank }) => rank,
};

export default perkTag;
