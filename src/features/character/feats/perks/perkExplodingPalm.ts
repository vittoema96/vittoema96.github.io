import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';

const perkExplodingPalm: PerkImplementation = {
    id: 'perkExplodingPalm',
    getRollActions: character => [
        {
            id: 'perkExplodingPalm',
            isApplicable: (_, item) => item.CATEGORY === 'unarmed',
            cost: { ap: 1 },
            // 3 CD at rank 1, 4 at rank 2, 5 at rank 3, for each Effect rolled
            getContent: t =>
                t('confirmExplodingPalm', {
                    cd: 2 + perkRank(character.perks, 'perkExplodingPalm'),
                }),
        },
    ],
};

export default perkExplodingPalm;
