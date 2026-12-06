import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';

const perkRareRetribution: PerkImplementation = {
    id: 'perkRareRetribution',
    // Defend action, enemy misses with a melee attack: 2/3/4 HP and 1/2/3 AP by rank
    manualAction: character => {
        const rank = perkRank(character.perks, 'perkRareRetribution');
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
