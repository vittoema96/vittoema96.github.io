import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkIntenseTraining: PerkImplementation = {
    id: 'perkIntenseTraining',
    getSpecialAllocationPointsBonus: ({ rank }) => rank,
};

export default perkIntenseTraining;
