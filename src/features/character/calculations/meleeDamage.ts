import { SpecialMap } from '@/features/character/model/special.ts';
import { TraitId } from '@/features/character/feats/traits.ts';
import { PerkId } from '@/features/character/feats/perks.ts';
import { getMeleeDamageBonus } from '@/features/character/feats/rules.ts';
import type { Origin } from '@/features/character/origins/types.ts';

/** Melee damage bonus (CD) given by STR alone: +1 at 7, +2 at 9, +3 at 11. */
export function getStrengthMeleeDamage(strength: number): number {
    if (strength >= 11) {
        return 3;
    }
    if (strength >= 9) {
        return 2;
    }
    return strength >= 7 ? 1 : 0;
}

export function calculateMeleeDamage(
    special: SpecialMap,
    traits: TraitId[],
    perks: PerkId[] = [],
    origin?: Origin,
) {
    return getStrengthMeleeDamage(special.strength) + getMeleeDamageBonus(perks, traits, origin);
}
