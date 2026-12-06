import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';

const perkTakingOneForTheTeam: PerkImplementation = {
    id: 'perkTakingOneForTheTeam',
    // TODO: the rank 1 CD roll and the rank 3 re-rolls are not implemented.
    // Rank 2+: taking an ally's damage adds 1 AP per rank to the group pool
    manualAction: character => {
        const rank = perkRank(character.perks, 'perkTakingOneForTheTeam');
        if (rank < 2) {
            return undefined;
        }
        return {
            type: 'gainAp',
            label: 'perkTakingOneForTheTeam',
            message: 'apGainTakingOneForTheTeam',
            ap: rank,
        };
    },
};

export default perkTakingOneForTheTeam;
