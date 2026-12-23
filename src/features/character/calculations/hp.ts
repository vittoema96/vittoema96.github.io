import { RawCharacter } from '@/features/character/model/types.ts';
import { SpecialMap } from '@/features/character/model/special.ts';

import { PerkId } from '@/features/character/feats/perks.ts';
import { TraitId } from '@/features/character/feats/traits.ts';
import { getMaxHpBonus } from '@/features/character/feats/rules.ts';
import { getEffectiveSpecial } from '@/features/character/implants.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import type { FeatSelection } from '../feats/types.ts';

type HpFields = Pick<RawCharacter, 'special' | 'level' | 'maxHpBonus' | 'rads' | 'currentHp'> &
    Partial<Pick<RawCharacter, 'implants'>>;

/**
 * Every HP value of a character, from the one formula shared by the display and the HP policy:
 * - baseMaxHp: Endurance + Luck + level - 1 + feat bonuses;
 * - maxHp: baseMaxHp + the manual bonus (at least 1), before rads;
 * - rads: capped at maxHp;
 * - effectiveMaxHp: maxHp - rads;
 * - currentHp: the saved value (full when missing), clamped to effectiveMaxHp.
 *
 * `special` is the display's: it may be lowered for a while (Hoarder). The HP policy leaves it out,
 * so dropping and picking up a load neither loses nor heals saved HP.
 */
export function getHpModel(
    save: HpFields,
    selection: FeatSelection,
    special: SpecialMap = getEffectiveSpecial(save.special, save.implants),
) {
    const baseMaxHp = calculateMaxHp(
        special,
        save.level,
        selection.perks,
        selection.traits,
        selection.origin,
    );
    // A negative manual bonus never takes max HP below 1; only rads can bring it to 0
    const maxHp = Math.max(1, baseMaxHp + (save.maxHpBonus ?? 0));
    const rads = Math.min(save.rads, maxHp);
    const effectiveMaxHp = maxHp - rads;
    const currentHp = Math.min(save.currentHp ?? effectiveMaxHp, effectiveMaxHp);
    return { baseMaxHp, maxHp, rads, effectiveMaxHp, currentHp };
}

/**
 * HP policy of an update. Returns the current HP to save.
 * - Max HP up: current HP gains the delta (unless the update set current HP explicitly).
 * - Max HP down: current HP is only clamped.
 * The saved value is clamped to the effective maximum (max HP minus rads), so rads lower current
 * HP when they rise and removing them never heals by itself.
 */
export function applyHpPolicy(
    prev: HpFields,
    prevSelection: FeatSelection,
    next: HpFields,
    nextSelection: FeatSelection,
    explicitHp: boolean,
): number {
    const prevModel = getHpModel(prev, prevSelection);
    const nextModel = getHpModel(next, nextSelection);
    const prevCurrentHp = prev.currentHp ?? prevModel.effectiveMaxHp;
    let currentHp: number;
    if (explicitHp) {
        currentHp = next.currentHp ?? nextModel.effectiveMaxHp;
    } else if (nextModel.maxHp > prevModel.maxHp) {
        currentHp = prevCurrentHp + (nextModel.maxHp - prevModel.maxHp);
    } else {
        currentHp = next.currentHp ?? prevCurrentHp;
    }
    // Clamped to the effective maximum: rads lower the saved value when they rise, and
    // removing them later leaves it where it was.
    return Math.min(currentHp, nextModel.effectiveMaxHp);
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
