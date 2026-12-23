import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** Attack against an Insect: Piercing 1, or +1 to its Piercing. */
const perkEntomologist: PerkImplementation = {
    id: 'perkEntomologist',
    getRollConditions: (_ctx, { itemData }) => (itemData ? [{ id: 'targetInsect' }] : []),
    getWeaponEffects: (_ctx, _character, _itemData, { conditions }) =>
        conditions.includes('targetInsect') ? ['effectPiercing:1'] : [],
};

export default perkEntomologist;
