import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** The chosen gender: 1 free re-roll on CHA tests to influence them, +1 CD on attacks. */
const perkBlackWidowLadyKiller: PerkImplementation = {
    id: 'perkBlackWidowLadyKiller',
    getRollConditions: (_ctx, { itemData, special }) =>
        itemData || special === 'charisma' ? [{ id: 'targetChosenGender' }] : [],
    getFreeRerolls: (_ctx, _character, itemData, roll) =>
        !itemData && roll?.special === 'charisma' && roll.conditions?.includes('targetChosenGender')
            ? 1
            : 0,
    getDamageRatingBonus: (_ctx, _character, _item, _itemData, _isSneakAttack, conditions) =>
        conditions?.includes('targetChosenGender') ? 1 : 0,
};

export default perkBlackWidowLadyKiller;
