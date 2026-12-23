import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitTryingToMakeADifference_sincereHelp: TraitImplementation = {
    id: 'traitTryingToMakeADifference_sincereHelp',
    getFreeRerolls: (_ctx, _character, _itemData, roll) => (roll?.skillId === 'speech' ? 1 : 0),
};

export default traitTryingToMakeADifference_sincereHelp;
