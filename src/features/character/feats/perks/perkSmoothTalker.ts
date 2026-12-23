import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** Barter or Speech in an opposed test: 1 free re-roll. */
const perkSmoothTalker: PerkImplementation = {
    id: 'perkSmoothTalker',
    getRollConditions: (_ctx, { skillId }) =>
        skillId === 'barter' || skillId === 'speech' ? [{ id: 'opposedTest' }] : [],
    getFreeRerolls: (_ctx, _character, _itemData, roll) =>
        (roll?.skillId === 'barter' || roll?.skillId === 'speech') &&
        roll.conditions?.includes('opposedTest')
            ? 1
            : 0,
};

export default perkSmoothTalker;
