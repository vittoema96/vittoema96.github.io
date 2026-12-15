import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkDaringNature: PerkImplementation = {
    id: 'perkDaringNature',
    // One free re-roll when the d20s bought cost more AP than the group pool had: the rest was
    // given to the GM
    getFreeRerolls: (_ctx, _character, _itemData, roll) => ((roll?.apToGm ?? 0) > 0 ? 1 : 0),
    getBlacklistedPerks: () => ['perkCautiousNature'],
};

export default perkDaringNature;
