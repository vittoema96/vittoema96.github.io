import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitTheChainThatBreaks_tagSkill: TraitImplementation = {
    id: 'traitTheChainThatBreaks_tagSkill',
    getSpecialtySkillBonuses: () => [{ bonus: 1, skills: ['energyWeapons', 'science', 'repair'] }],
};

export default traitTheChainThatBreaks_tagSkill;
