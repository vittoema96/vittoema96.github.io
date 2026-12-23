import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitHiddenHunted_supplyCaches: TraitImplementation = {
    id: 'traitHiddenHunted_supplyCaches',
    manualAction: {
        type: 'confirm',
        label: 'traitHiddenHunted_supplyCaches',
        message: 'traitHiddenHunted_supplyCachesDescription',
        luckCost: 1,
    },
};

export default traitHiddenHunted_supplyCaches;
