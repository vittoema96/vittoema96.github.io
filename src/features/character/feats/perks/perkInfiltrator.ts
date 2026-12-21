import type { PerkImplementation } from '@/features/character/feats/types.ts';

// "When you attempt a Lockpick skill test to unlock a door or container, you may re-roll 1d20."
// Lockpick tests are almost always doors and containers, so every Lockpick test counts.
const perkInfiltrator: PerkImplementation = {
    id: 'perkInfiltrator',
    getFreeRerolls: (_ctx, _character, _itemData, roll) => (roll?.skillId === 'lockpick' ? 1 : 0),
};

export default perkInfiltrator;
