import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';
import { isCloseCombat } from '@/features/item/utils.ts';
import { apparel } from '@/data';

const SUPER_MUTANT_ORIGINS = ['superMutant', 'nightkin'];

const perkArmsBreaking: PerkImplementation = {
    id: 'perkArmsBreaking',
    getRollActions: character => [
        {
            id: 'perkArmsBreaking',
            // Melee attack, in Power Armor or as a super mutant
            isApplicable: (char, item) =>
                isCloseCombat(item.CATEGORY) &&
                (SUPER_MUTANT_ORIGINS.includes(char.origin?.id ?? '') ||
                    char.items.some(i => i.equipped && apparel[i.id]?.CATEGORY === 'powerArmor')),
            // 3 AP at rank 1, 2 at rank 2, 1 at rank 3
            cost: { ap: Math.max(1, 4 - perkRank(character.perks, 'perkArmsBreaking')) },
            getContent: t => t('confirmArmsBreaking'),
        },
    ],
};

export default perkArmsBreaking;
