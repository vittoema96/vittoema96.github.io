import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkGrimReaper: PerkImplementation = {
    id: 'perkGrimReaper',
    // After a kill: 1 CD, an Effect adds 2 AP to the group pool
    manualAction: {
        type: 'combatDice',
        label: 'perkGrimReaper',
        diceCount: 1,
        description: 'perkGrimReaperDescription',
        apOnEffect: 2,
    },
};

export default perkGrimReaper;
