import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkSuppressor: PerkImplementation = {
    id: 'perkSuppressor',
    getRollActions: ({ rank }) => [
        {
            id: 'perkSuppressor',
            // Any successful attack (the button only enables after the damage roll)
            isApplicable: () => true,
            cost: { ap: 1 },
            getContent: t => t('confirmSuppressor', { cd: rank }),
        },
    ],
};

export default perkSuppressor;
