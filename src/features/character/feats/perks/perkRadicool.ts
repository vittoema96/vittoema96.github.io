import type { PerkImplementation } from '@/features/character/feats/types.ts';
import type { Character } from '@/features/character/model/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

/** 1, 2 or 3 at Radiation damage of a quarter, half or three quarters of max HP; else 0. */
function radicoolLevel(character: Character): number {
    const ratio = character.maxHp > 0 ? character.rads / character.maxHp : 0;
    return ratio >= 0.75 ? 3 : ratio >= 0.5 ? 2 : ratio >= 0.25 ? 1 : 0;
}

// Rads ≥ ¼ / ½ / ¾ of max HP: re-roll 1/2/3 d20 on STR-based tests and +1/+2/+3 CD to melee attacks.
const perkRadicool: PerkImplementation = {
    id: 'perkRadicool',
    getFreeRerolls: (_ctx, character, _itemData, roll) =>
        roll?.special === 'strength' ? radicoolLevel(character) : 0,
    getDamageRatingBonus: (_ctx, character, _item, itemData) =>
        isCloseCombat(itemData.CATEGORY) ? radicoolLevel(character) : 0,
};

export default perkRadicool;
