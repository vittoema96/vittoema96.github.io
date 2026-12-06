import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { apOptions } from '@/features/character/feats/utils.ts';

const perkLightStep: PerkImplementation = {
    id: 'perkLightStep',
    // TODO: the re-roll on AGI + Athletics tests against pressure-plate traps is not implemented.
    // One complication ignored per AP on an Agility-based test
    manualAction: {
        type: 'spendAp',
        label: 'perkLightStep',
        options: apOptions('apSpendLightStep', ap => ({ count: ap }), 3),
    },
};

export default perkLightStep;
