import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

const perkHackAndSlash: PerkImplementation = {
    id: 'perkHackAndSlash',
    getRollActions: character => {
        const rank = perkRank(character.perks, 'perkHackAndSlash');
        return [
            {
                id: 'perkHackAndSlash',
                isApplicable: (_, item) => isCloseCombat(item.CATEGORY),
                // One extra enemy within Reach per rank
                getMaxUses: () => rank,
                usesLabel: 'extraTargets',
                // Each target costs its Defense in AP; at rank 3, 1 less (minimum 1)
                apCostInput: {
                    label: 'targetDefense',
                    getCost: defense => (rank >= 3 ? Math.max(1, defense - 1) : defense),
                },
                getContent: (t, totalDamage) =>
                    `${t('damage')}: ${totalDamage}\n\n${t('confirmHackAndSlash')}`,
            },
        ];
    },
};

export default perkHackAndSlash;
