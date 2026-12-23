import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

/** Melee attack after moving into reach in the same turn: 1 free re-roll, +1 CD at rank 2. */
const perkBlitz: PerkImplementation = {
    id: 'perkBlitz',
    getRollConditions: (_ctx, { itemData }) =>
        isCloseCombat(itemData?.CATEGORY) ? [{ id: 'movedIntoReach' }] : [],
    getFreeRerolls: (_ctx, _character, itemData, roll) =>
        isCloseCombat(itemData?.CATEGORY) && roll?.conditions?.includes('movedIntoReach') ? 1 : 0,
    getDamageRatingBonus: ({ rank }, _character, _item, itemData, _isSneakAttack, conditions) =>
        rank >= 2 && isCloseCombat(itemData.CATEGORY) && conditions?.includes('movedIntoReach')
            ? 1
            : 0,
};

export default perkBlitz;
