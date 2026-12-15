import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitWindingWayOfTheGreatSnake_poisonResistance: TraitImplementation = {
    id: 'traitWindingWayOfTheGreatSnake_poisonResistance',
    getPoisonResistance: (_, level: number) => 1 + Math.floor(Math.max(level, 0) / 5),
};

export default traitWindingWayOfTheGreatSnake_poisonResistance;
