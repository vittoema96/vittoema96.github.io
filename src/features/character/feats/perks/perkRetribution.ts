import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkRetribution: PerkImplementation = {
    id: 'perkRetribution',
    // Once per round per rank: the player presses it when their DR stopped all the damage
    manualAction: {
        type: 'gainAp',
        label: 'perkRetribution',
        message: 'apGainRetribution',
        ap: 1,
        hp: 1,
    },
};

export default perkRetribution;
