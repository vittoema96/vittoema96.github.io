import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitTriggerDiscipline: TraitImplementation = {
    id: 'traitTriggerDiscipline',
    getFireRateBonus: (_ctx, _character, weapon) => {
        if (
            ['smallGuns', 'energyWeapons'].includes(weapon.CATEGORY) &&
            Number(weapon.FIRE_RATE) > 0
        ) {
            return -1;
        }
        return 0;
    },
    getFreeRerolls: (_ctx, _character, weapon) => {
        if (weapon && ['smallGuns', 'energyWeapons'].includes(weapon.CATEGORY)) {
            return 1;
        }
        return 0;
    },
};

export default traitTriggerDiscipline;
