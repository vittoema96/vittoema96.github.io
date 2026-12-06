import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkInspirational: PerkImplementation = {
    id: 'perkInspirational',
    // +1 to the group pool maximum, for the whole party: two Inspirational members give +2
    getGroupApMaxBonus: () => 1,
};

export default perkInspirational;
