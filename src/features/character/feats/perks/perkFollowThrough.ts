import type { PerkImplementation } from '@/features/character/feats/types.ts';

// Allies' attacks on the same enemy get the bonus too: they add it by hand.
/** Attack against an enemy hit by your ranged sneak attack: +1 CD per rank. */
const perkFollowThrough: PerkImplementation = {
    id: 'perkFollowThrough',
    getRollConditions: (_ctx, { itemData }) => (itemData ? [{ id: 'targetSurprised' }] : []),
    getDamageRatingBonus: ({ rank }, _character, _item, _itemData, _isSneakAttack, conditions) =>
        conditions?.includes('targetSurprised') ? rank : 0,
};

export default perkFollowThrough;
