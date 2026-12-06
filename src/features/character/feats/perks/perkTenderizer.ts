import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';

const perkTenderizer: PerkImplementation = {
    id: 'perkTenderizer',
    getRollActions: character => [
        {
            id: 'perkTenderizer',
            // Melee or ranged hit: any weapon
            isApplicable: () => true,
            cost: { ap: 1 },
            getContent: t =>
                t('confirmTenderizer', { cd: perkRank(character.perks, 'perkTenderizer') }),
        },
    ],
};

export default perkTenderizer;
