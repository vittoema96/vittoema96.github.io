import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { apOptions } from '@/features/character/feats/utils.ts';

const perkQuackSurgeon: PerkImplementation = {
    id: 'perkQuackSurgeon',
    // 2 HP per AP when First Aid uses an alcoholic drink
    manualAction: {
        type: 'spendAp',
        label: 'perkQuackSurgeon',
        options: apOptions('apSpendQuackSurgeon', ap => ({ hp: ap * 2 })),
    },
};

export default perkQuackSurgeon;
