import type { PerkImplementation } from '@/features/character/feats/types.ts';

// Rank 2 (threatening as a major action, STR + Speech at difficulty 2) is a normal Speech test
// with another SPECIAL: the player sets it up in the popup.
/** Speech test to threaten or scare: 1 free re-roll. */
const perkTerrifyingPresence: PerkImplementation = {
    id: 'perkTerrifyingPresence',
    getRollConditions: (_ctx, { skillId }) => (skillId === 'speech' ? [{ id: 'threatening' }] : []),
    getFreeRerolls: (_ctx, _character, _itemData, roll) =>
        roll?.skillId === 'speech' && roll.conditions?.includes('threatening') ? 1 : 0,
};

export default perkTerrifyingPresence;
