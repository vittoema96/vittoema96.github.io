import type { FeatApOption, PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';

const perkSquadManeuvers: PerkImplementation = {
    id: 'perkSquadManeuvers',
    manualAction: character => {
        const options: FeatApOption[] = [{ ap: 2, text: 'apSpendSquadManeuversHour' }];
        // Rank 2: bring an ally along with an extra Move minor action
        if (perkRank(character.perks, 'perkSquadManeuvers') >= 2) {
            options.push({ ap: 1, text: 'apSpendSquadManeuversAlly' });
        }
        return { type: 'spendAp', label: 'perkSquadManeuvers', options };
    },
};

export default perkSquadManeuvers;
