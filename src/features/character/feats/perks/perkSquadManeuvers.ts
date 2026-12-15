import type { FeatApOption, PerkImplementation } from '@/features/character/feats/types.ts';

const perkSquadManeuvers: PerkImplementation = {
    id: 'perkSquadManeuvers',
    manualAction: ({ rank }) => {
        const options: FeatApOption[] = [{ ap: 2, text: 'apSpendSquadManeuversHour' }];
        // Rank 2: bring an ally along with an extra Move minor action
        if (rank >= 2) {
            options.push({ ap: 1, text: 'apSpendSquadManeuversAlly' });
        }
        return { type: 'spendAp', label: 'perkSquadManeuvers', options };
    },
};

export default perkSquadManeuvers;
