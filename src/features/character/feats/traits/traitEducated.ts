import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitEducated: TraitImplementation = {
    id: 'traitEducated',
    getSpecialtyPointsBonus: () => 1,
};

export default traitEducated;
