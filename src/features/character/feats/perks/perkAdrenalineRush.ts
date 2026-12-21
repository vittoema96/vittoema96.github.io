import type { PerkImplementation } from '@/features/character/feats/types.ts';

/**
 * Below maximum HP, STR counts as 10 for every STR-based test and melee attack. The roll's SPECIAL
 * map is used only for the attribute the test uses, so STR 10 matters only where STR is rolled
 * (whatever the skill) and in melee damage. A higher STR (Power Armor) is kept.
 */
const perkAdrenalineRush: PerkImplementation = {
    id: 'perkAdrenalineRush',
    getRollSpecialModifiers: (_, character) =>
        character.currentHp < character.maxHp
            ? [{ special: 'strength', apply: current => Math.max(current, 10) }]
            : [],
};

export default perkAdrenalineRush;
