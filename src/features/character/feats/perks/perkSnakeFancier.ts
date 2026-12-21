import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** Snakeater: +2 poison DR. */
const perkSnakeFancier: PerkImplementation = {
    id: 'perkSnakeFancier',
    getPoisonResistance: () => 2,
};

export default perkSnakeFancier;
