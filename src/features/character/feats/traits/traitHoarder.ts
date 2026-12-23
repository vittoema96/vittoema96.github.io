import type { TraitImplementation } from '@/features/character/feats/types.ts';
import { SPECIAL } from '@/features/character/model/special.ts';
import { getSpecialBonus } from '@/features/character/feats/specialModifiers.ts';

const traitHoarder: TraitImplementation = {
    id: 'traitHoarder',
    modifyMaxWeight: (_, currentMaxWeight) => currentMaxWeight + 12.5,
    getSpecialModifiers: (_, { currentWeight }) =>
        currentWeight < 80 ? getSpecialBonus([...SPECIAL], -1) : [],
};

export default traitHoarder;
