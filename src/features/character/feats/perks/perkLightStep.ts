import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { apOptions } from '@/features/character/feats/utils.ts';

const perkLightStep: PerkImplementation = {
    id: 'perkLightStep',
    // AGI + Athletics against a pressure plate or similar trap: 1 free re-roll
    getRollConditions: (_ctx, { skillId, special }) =>
        skillId === 'athletics' && special === 'agility' ? [{ id: 'pressureTrap' }] : [],
    getFreeRerolls: (_ctx, _character, _itemData, roll) =>
        roll?.skillId === 'athletics' &&
        roll.special === 'agility' &&
        roll.conditions?.includes('pressureTrap')
            ? 1
            : 0,
    // One complication ignored per AP on an Agility-based test
    manualAction: {
        type: 'spendAp',
        label: 'perkLightStep',
        options: apOptions('apSpendLightStep', ap => ({ count: ap }), 3),
    },
};

export default perkLightStep;
