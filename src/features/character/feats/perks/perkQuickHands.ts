import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

const perkQuickHands: PerkImplementation = {
    id: 'perkQuickHands',
    getRollActions: () => [
        {
            id: 'perkQuickHands',
            // Every weapon with a Fire Rate, 0 included: +2 lets it buy dice for this attack
            isApplicable: (_, item) =>
                !isCloseCombat(item.CATEGORY) && Number.isFinite(Number(item.FIRE_RATE)),
            cost: { ap: 2 },
            beforeRoll: true,
            fireRateAdd: 2,
            getContent: t => t('confirmQuickHands'),
        },
    ],
};

export default perkQuickHands;
