import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkCautiousNature: PerkImplementation = {
    id: 'perkCautiousNature',
    // One free re-roll when some of the d20s bought were paid from the group pool
    getFreeRerolls: (_, __, ctx) => ((ctx?.apFromPool ?? 0) > 0 ? 1 : 0),
    getBlacklistedPerks: () => ['perkDaringNature'],
};

export default perkCautiousNature;
