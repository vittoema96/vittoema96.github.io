import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';
import { perkRank } from '@/features/character/feats/utils.ts';

const perkGunFu: PerkImplementation = {
    id: 'perkGunFu',
    // TODO: Target selection for the extra hits is not implemented: the damage is shared by hand.
    //       Could also let the player choose how many extra hits to spend in one go, instead of
    //       pressing the button once per hit (rank N = N presses, each with its own AP and ammo cost).
    getRollActions: () => [{
        id: 'perkGunFu',
        isApplicable: (_, item) => !isCloseCombat(item.CATEGORY),
        getMaxUses: (char) => perkRank(char.perks, 'perkGunFu'),
        cost: {
            ammo: 1,
            ap: 1
        },
        getContent: (t, totalDamage) => {
            return `${t('damage')}: ${totalDamage}\n\n` +
                   `${t('confirmGunFu')} (1 ${t('ammo')})`
        }
    }]
}

export default perkGunFu;
