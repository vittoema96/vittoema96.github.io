import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkMissFortune: PerkImplementation = {
    id: 'perkMissFortune',
    // Once per combat (not tracked): 1 Luck for 1d20 on her table, plus 1 d20 per AP up to the rank
    manualAction: ({ rank }) => ({
        type: 'd20Table',
        label: 'perkMissFortune',
        luckCost: 1,
        maxApDice: rank,
        results: [
            { upTo: 8, text: 'missFortuneLimb' },
            { upTo: 12, text: 'missFortuneWeapon' },
            { upTo: 18, text: 'missFortuneExplosive' },
            { upTo: 20, text: 'missFortuneProne' },
        ],
    }),
};

export default perkMissFortune;
