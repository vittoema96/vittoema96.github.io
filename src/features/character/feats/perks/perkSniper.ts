import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

/** Aimed ranged attack, two-handed Accurate weapon: a hit location costs no difficulty. */
const perkSniper: PerkImplementation = {
    id: 'perkSniper',
    ignoresHitLocationDifficulty: (_ctx, itemData, { isAiming }) =>
        isAiming &&
        !isCloseCombat(itemData.CATEGORY) &&
        itemData.QUALITIES.includes('qualityTwoHanded') &&
        itemData.QUALITIES.includes('qualityAccurate'),
};

export default perkSniper;
