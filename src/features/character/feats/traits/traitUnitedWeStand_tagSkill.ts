import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitUnitedWeStand_tagSkill: TraitImplementation = {
    id: 'traitUnitedWeStand_tagSkill',
    getSpecialtySkillBonuses: () => [{ bonus: 1, skills: ['energyWeapons', 'smallGuns'] }],
};

export default traitUnitedWeStand_tagSkill;
