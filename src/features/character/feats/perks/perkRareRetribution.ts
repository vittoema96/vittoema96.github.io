import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkRareRetribution: PerkImplementation = {
    id: 'perkRareRetribution',
    // Defend action, enemy misses with a melee attack: 2/3/4 HP and 1/2/3 AP by rank
    manualAction: ({ rank }) => {
        return {
            type: 'gainAp',
            label: 'perkRareRetribution',
            message: 'apGainRareRetribution',
            ap: rank,
            hp: rank + 1,
        };
    },
};

export default perkRareRetribution;
