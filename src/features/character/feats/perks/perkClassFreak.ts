import type { PerkImplementation } from '@/features/character/feats/types.ts';

// The CD that may stop a mutated human from attacking is rolled by hand, on the GM's turn.
/** CHA test to influence a mutated human: 1 free re-roll. */
const perkClassFreak: PerkImplementation = {
    id: 'perkClassFreak',
    getRollConditions: (_ctx, { itemData, special }) =>
        !itemData && special === 'charisma' ? [{ id: 'targetMutatedHuman' }] : [],
    getFreeRerolls: (_ctx, _character, itemData, roll) =>
        !itemData && roll?.special === 'charisma' && roll.conditions?.includes('targetMutatedHuman')
            ? 1
            : 0,
};

export default perkClassFreak;
