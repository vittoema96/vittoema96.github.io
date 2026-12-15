import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkSkilled: PerkImplementation = {
    id: 'perkSkilled',
    getSkillPointsBonus: ({ rank }) => rank * 2,
};

export default perkSkilled;
