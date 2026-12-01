import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkBetterCriticals: PerkImplementation = {
    id: 'perkBetterCriticals',
    getRollActions: () => [
        {
            id: 'perkBetterCriticals',
            // Any weapon, as long as the attack inflicted damage (the button only enables after a roll)
            isApplicable: () => true,
            cost: { luck: 1 },
            getContent: t => t('confirmBetterCriticals'),
        },
    ],
};

export default perkBetterCriticals;
