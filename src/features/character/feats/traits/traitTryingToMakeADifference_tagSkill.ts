import type { TraitImplementation } from '@/features/character/feats/types.ts';
import type { SkillType } from '@/features/character/model/skills.ts';

const traitTryingToMakeADifference_tagSkill: TraitImplementation = {
    id: 'traitTryingToMakeADifference_tagSkill',
    getSpecialtySkillBonuses: () => [
        {
            bonus: 1,
            skills: ['medicine', 'repair', 'science', 'speech'] as SkillType[],
        },
    ],
};

export default traitTryingToMakeADifference_tagSkill;
