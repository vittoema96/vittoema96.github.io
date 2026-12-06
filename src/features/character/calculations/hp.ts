import { RawCharacter } from '@/features/character/model/types.ts';
import { SpecialMap } from '@/features/character/model/special.ts';

import { PerkId } from '@/features/character/feats/perks.ts';
import { TraitId } from '@/features/character/feats/traits.ts';
import { getMaxHpBonus } from '@/features/character/feats/rules';
import { getEffectiveSpecial } from '@/features/character/implants.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import type { FeatSelection } from '../feats/types.ts';

type HpFields = Pick<RawCharacter, 'special' | 'level' | 'maxHpBonus' | 'rads' | 'currentHp'> &
    Partial<Pick<RawCharacter, 'implants'>>;

/**
 * Every HP value of a character, from the one formula shared by the display and the HP policy:
 * - baseMaxHp: Endurance + Luck + level - 1 + feat bonuses;
 * - maxHp: baseMaxHp + the manual bonus, before rads;
 * - rads: capped at maxHp;
 * - effectiveMaxHp: maxHp - rads;
 * - currentHp: the saved value (full when missing), clamped to effectiveMaxHp.
 */
export function getHpModel(save: HpFields, selection: FeatSelection) {
    const baseMaxHp = calculateMaxHp(
        getEffectiveSpecial(save.special, save.implants),
        save.level,
        selection.perks,
        selection.traits,
        selection.origin,
    );
    // TODO 0 as min is correct? or should it be 1? (or even negative values allowed?)
    const maxHp = Math.max(0, baseMaxHp + (save.maxHpBonus ?? 0));
    const rads = Math.min(save.rads, maxHp);
    const effectiveMaxHp = maxHp - rads;
    const currentHp = Math.min(save.currentHp ?? effectiveMaxHp, effectiveMaxHp);
    return { baseMaxHp, maxHp, rads, effectiveMaxHp, currentHp };
}

/**
 * HP policy of an update. Returns the current HP to save.
 * - Max HP up: current HP gains the delta (unless the update set current HP explicitly).
 * - Max HP down: current HP is only clamped.
 * The saved value is clamped to max HP before rads, so removing rads never heals by itself; the
 * display clamps it further to the effective maximum.
 */
export function applyHpPolicy(
    prev: HpFields,
    prevSelection: FeatSelection,
    next: HpFields,
    nextSelection: FeatSelection,
    explicitHp: boolean,
): number {
    const prevMaxHp = getHpModel(prev, prevSelection).maxHp;
    const nextMaxHp = getHpModel(next, nextSelection).maxHp;
    const prevCurrentHp = prev.currentHp ?? prevMaxHp;
    let currentHp: number;
    if (explicitHp) {
        currentHp = next.currentHp ?? nextMaxHp;
    } else if (nextMaxHp > prevMaxHp) {
        currentHp = prevCurrentHp + (nextMaxHp - prevMaxHp);
    } else {
        currentHp = next.currentHp ?? prevCurrentHp;
    }
    return Math.min(currentHp, nextMaxHp);
}

export const calculateMaxHp = (
    special: SpecialMap,
    level: number,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number => {
    return (
        special.endurance + getMaxHpBonus(special, perks, traits, origin) + special.luck + level - 1
    );
};
