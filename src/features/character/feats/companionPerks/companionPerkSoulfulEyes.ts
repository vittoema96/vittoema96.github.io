import type { CompanionPerkImplementation } from '@/features/character/feats/types.ts';

/** CHA + Speech test the companion assists: 1 free re-roll. */
const companionPerkSoulfulEyes: CompanionPerkImplementation = {
    id: 'companionPerkSoulfulEyes',
    getRollConditions: (_ctx, { skillId, special }) =>
        skillId === 'speech' && special === 'charisma' ? [{ id: 'companionAssists' }] : [],
    getFreeRerolls: (_ctx, _character, _itemData, roll) =>
        roll?.skillId === 'speech' &&
        roll.special === 'charisma' &&
        roll.conditions?.includes('companionAssists')
            ? 1
            : 0,
};

export default companionPerkSoulfulEyes;
