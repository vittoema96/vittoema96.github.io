import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitSmallFrame: TraitImplementation = {
    id: 'traitSmallFrame',
    getMaxWeightOverride: (_, special) => 75 + special.strength * 2.5,
    // AGI test (not an attack) that relies on balance or contortion: 1 free re-roll
    getRollConditions: (_ctx, { itemData, special }) =>
        !itemData && special === 'agility' ? [{ id: 'balanceOrContortion' }] : [],
    getFreeRerolls: (_ctx, _character, itemData, roll) =>
        !itemData && roll?.special === 'agility' && roll.conditions?.includes('balanceOrContortion')
            ? 1
            : 0,
};

export default traitSmallFrame;
