import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { apOptions } from '@/features/character/feats/utils.ts';

const perkGreenThumb: PerkImplementation = {
    id: 'perkGreenThumb',
    // Foraging: 2 items, plus 2 per AP
    manualAction: {
        type: 'spendAp',
        label: 'perkGreenThumb',
        options: apOptions('apSpendGreenThumb', ap => ({ items: 2 + ap * 2 })),
    },
};

export default perkGreenThumb;
