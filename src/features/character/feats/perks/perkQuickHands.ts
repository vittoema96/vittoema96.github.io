import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

const perkQuickHands: PerkImplementation = {
    id: 'perkQuickHands',
    getRollActions: () => [
        {
            id: 'perkQuickHands',
            // Ranged weapons that can buy extra dice with ammo
            isApplicable: (_, item) =>
                !isCloseCombat(item.CATEGORY) && (Number(item.FIRE_RATE) || 0) > 0,
            cost: { ap: 2 },
            beforeRoll: true,
            fireRateMultiplier: 2,
            getContent: t => t('confirmQuickHands'),
        },
    ],
};

export default perkQuickHands;
