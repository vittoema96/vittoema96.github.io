import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitTryingToMakeADifference_nonViolence: TraitImplementation = {
    id: 'traitTryingToMakeADifference_nonViolence',
    manualAction: {
        type: 'confirm',
        label: 'traitTryingToMakeADifference_nonViolence',
        message: 'traitTryingToMakeADifference_nonViolenceDescription',
        luckCost: 1,
    },
};

export default traitTryingToMakeADifference_nonViolence;
