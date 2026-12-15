import type { PerkImplementation } from '@/features/character/feats/types.ts';

export const perkMeltdown: PerkImplementation = {
    id: 'perkMeltdown',
    // TODO: Resolve the kill-triggered energy explosion, Combat Dice roll, and
    //       Close-range creature damage once target context and area effects exist.
    getRollActions: () => [
        {
            id: 'perkMeltdown',
            isApplicable: (_, item) => item.CATEGORY === 'energyWeapons',
            // The explosion rolls half the attack's damage dice; each effect is one enemy hit
            diceRoll: {
                getDiceCount: damageDice => Math.floor(damageDice / 2),
                title: 'meltdownTitle',
                description: 'meltdownRollDice',
                result: 'meltdownResult',
            },
            getContent: () => '',
        },
    ],
};

export default perkMeltdown;
