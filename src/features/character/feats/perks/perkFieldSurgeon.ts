import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { apOptions } from '@/features/character/feats/utils.ts';

const perkFieldSurgeon: PerkImplementation = {
    id: 'perkFieldSurgeon',
    // 3 HP per AP with a Stimpak, 1 Radiation damage per AP with RadAway
    manualAction: {
        type: 'spendAp',
        label: 'perkFieldSurgeon',
        options: apOptions('apSpendFieldSurgeon', ap => ({ hp: ap * 3, rads: ap })),
    },
};

export default perkFieldSurgeon;
