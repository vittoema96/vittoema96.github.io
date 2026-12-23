import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRadSponge_radiationResistance: TraitImplementation = {
    id: 'traitRadSponge_radiationResistance',
    getLocationDRBonus: () => ({ radiation: 1 }),
};

export default traitRadSponge_radiationResistance;
