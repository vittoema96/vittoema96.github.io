import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkLifeGiver: PerkImplementation = {
    id: 'perkLifeGiver',
    getMaxHpBonus: ({ rank }, special) => special.endurance * rank,
};

export default perkLifeGiver;
