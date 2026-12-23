import type { PerkImplementation } from '@/features/character/feats/types.ts';

// The CD that may stop a robot from attacking is rolled by hand, on the GM's turn.
/** CHA test to influence a robot: 1 free re-roll. */
const perkMechanicalMenace: PerkImplementation = {
    id: 'perkMechanicalMenace',
    getRollConditions: (_ctx, { itemData, special }) =>
        !itemData && special === 'charisma' ? [{ id: 'targetRobot' }] : [],
    getFreeRerolls: (_ctx, _character, itemData, roll) =>
        !itemData && roll?.special === 'charisma' && roll.conditions?.includes('targetRobot')
            ? 1
            : 0,
};

export default perkMechanicalMenace;
