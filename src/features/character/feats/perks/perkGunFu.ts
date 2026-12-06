import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';
import { perkRank } from '@/features/character/feats/utils.ts';

const perkGunFu: PerkImplementation = {
    id: 'perkGunFu',
    // TODO: Target selection for the extra hits is not implemented: the damage is shared by hand.
    getRollActions: () => [
        {
            id: 'perkGunFu',
            isApplicable: (_, item) => !isCloseCombat(item.CATEGORY),
            // One extra target per rank, chosen in one or more goes
            getMaxUses: char => perkRank(char.perks, 'perkGunFu'),
            cost: { ammo: 1, ap: 1 },
            usesLabel: 'extraTargets',
            getContent: (t, totalDamage) =>
                `${t('damage')}: ${totalDamage}\n\n${t('confirmGunFu')}`,
        },
    ],
};

export default perkGunFu;
