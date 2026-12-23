import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** Attack against a Mutated Mammal, Lizard or Insect: Vicious. */
const perkHunter: PerkImplementation = {
    id: 'perkHunter',
    getRollConditions: (_ctx, { itemData }) => (itemData ? [{ id: 'targetMutatedAnimal' }] : []),
    getWeaponEffects: (_ctx, _character, _itemData, { conditions }) =>
        conditions.includes('targetMutatedAnimal') ? ['effectVicious'] : [],
};

export default perkHunter;
