import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** Attack against a Glowing enemy: +1 CD per rank. */
const perkGlowSight: PerkImplementation = {
    id: 'perkGlowSight',
    getRollConditions: (_ctx, { itemData }) => (itemData ? [{ id: 'targetGlowing' }] : []),
    getDamageRatingBonus: ({ rank }, _character, _item, _itemData, _isSneakAttack, conditions) =>
        conditions?.includes('targetGlowing') ? rank : 0,
};

export default perkGlowSight;
