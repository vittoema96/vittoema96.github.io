import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { CompanionTypeDefinition } from '@/features/character/model/companion.ts';

/** Dogmeat's profile (Corebook p.63). */
export const defaultDog: CompanionTypeDefinition = {
    type: 'dog',
    special: {
        body: 5,
        mind: 4,
    },
    skills: {
        melee: 2,
        guns: 0,
        other: 1,
    },
    maxHp: 6,
    defense: 1,
    dr: {
        physical: 0,
        energy: 0,
        radiation: 0,
        poison: 0,
    },
    items: [
        {
            id: 'weaponDogBite',
            skill: 'melee',
            quantity: 1,
            mods: [],
        },
    ],
};

const perkDogmeat: PerkImplementation = {
    id: 'perkDogmeat',
    getAvailableCompanions: () => ['dog'],
};

export default perkDogmeat;
