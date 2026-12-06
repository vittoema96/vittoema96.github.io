import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkGunRunner: PerkImplementation = {
    id: 'perkGunRunner',
    manualAction: {
        type: 'spendAp',
        label: 'perkGunRunner',
        options: [{ ap: 1, text: 'apSpendExtraZone' }],
    },
};

export default perkGunRunner;
