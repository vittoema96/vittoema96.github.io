import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkDeadManSprinting: PerkImplementation = {
    id: 'perkDeadManSprinting',
    manualAction: {
        type: 'spendAp',
        label: 'perkDeadManSprinting',
        options: [{ ap: 1, text: 'apSpendExtraZone' }],
    },
};

export default perkDeadManSprinting;
