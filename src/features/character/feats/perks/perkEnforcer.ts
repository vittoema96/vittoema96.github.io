import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

/** Ranged attack with a shotgun at a chosen hit location: Debilitating. */
const perkEnforcer: PerkImplementation = {
    id: 'perkEnforcer',
    getAttackQualities: (_ctx, itemData, { hitLocation }) =>
        hitLocation && !isCloseCombat(itemData.CATEGORY) && itemData.TAGS.includes('shotgun')
            ? ['qualityDebilitating']
            : [],
};

export default perkEnforcer;
