import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** First Aid to treat an injury: 1 free re-roll. */
const perkMedic: PerkImplementation = {
    id: 'perkMedic',
    getRollConditions: (_ctx, { skillId }) =>
        skillId === 'medicine' ? [{ id: 'treatingInjury' }] : [],
    getFreeRerolls: (_ctx, _character, _itemData, roll) =>
        roll?.skillId === 'medicine' && roll.conditions?.includes('treatingInjury') ? 1 : 0,
};

export default perkMedic;
