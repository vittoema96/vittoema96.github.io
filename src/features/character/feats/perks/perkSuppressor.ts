import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { perkRank } from '@/features/character/feats/utils.ts';

const perkSuppressor: PerkImplementation = {
    id: 'perkSuppressor',
    getRollActions: character => [
        {
            id: 'perkSuppressor',
            // Any successful attack (the button only enables after the damage roll)
            isApplicable: () => true,
            cost: { ap: 1 },
            getContent: t =>
                t('confirmSuppressor', { cd: perkRank(character.perks, 'perkSuppressor') }),
        },
    ],
};

export default perkSuppressor;
