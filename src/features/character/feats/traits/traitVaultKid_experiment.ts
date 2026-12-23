import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitVaultKid_experiment: TraitImplementation = {
    id: 'traitVaultKid_experiment',
    manualAction: {
        type: 'confirm',
        label: 'traitVaultKid_experiment',
        message: 'traitVaultKid_experimentDescription',
        luckCost: -1,
    },
};

export default traitVaultKid_experiment;
