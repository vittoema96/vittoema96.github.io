import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitFamilyChairmen: TraitImplementation = {
    id: 'traitFamilyChairmen',
    getFreeRerolls: (_ctx, _character, _itemData, roll) =>
        roll?.skillId && roll.special === 'charisma' ? 1 : 0,
};

export default traitFamilyChairmen;
