import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkStrongBack: PerkImplementation = {
    id: 'perkStrongBack',
    modifyMaxWeight: ({ rank }, currentMaxWeight) => currentMaxWeight + 12.5 * rank,
};

export default perkStrongBack;
