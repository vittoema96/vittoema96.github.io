import type { TraitImplementation } from '@/features/character/feats/types.ts';
import { getSpecialBonus } from '@/features/character/feats/specialModifiers.ts';

const isBelowHalfHp = ({ currentHp, maxHp }: { currentHp: number; maxHp: number }) =>
    currentHp < Math.ceil(maxHp / 2);

const traitHotBlooded: TraitImplementation = {
    id: 'traitHotBlooded',
    getDamageRatingBonus: (_, character) => (isBelowHalfHp(character) ? 1 : 0),
    getSpecialModifiers: (_, { hp }) =>
        hp && isBelowHalfHp(hp) ? getSpecialBonus(['perception', 'agility'], -2) : [],
};

export default traitHotBlooded;
