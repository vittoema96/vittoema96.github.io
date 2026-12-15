import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkTenderizer: PerkImplementation = {
    id: 'perkTenderizer',
    getRollActions: ({ rank }) => [
        {
            id: 'perkTenderizer',
            // Melee or ranged hit: any weapon
            isApplicable: () => true,
            cost: { ap: 1 },
            getContent: t => t('confirmTenderizer', { cd: rank }),
        },
    ],
};

export default perkTenderizer;
