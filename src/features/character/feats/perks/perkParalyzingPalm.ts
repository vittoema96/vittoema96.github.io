import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** Unarmed attack at a chosen hit location: Stun. Every Unarmed weapon counts, as for Iron Fist. */
const perkParalyzingPalm: PerkImplementation = {
    id: 'perkParalyzingPalm',
    getWeaponEffects: (_ctx, _character, itemData, { hitLocation }) =>
        hitLocation && itemData.CATEGORY === 'unarmed' ? ['effectStun'] : [],
};

export default perkParalyzingPalm;
