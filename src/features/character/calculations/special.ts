import type { Origin } from '@/features/character/origins/types.ts';
import type { RawCharacter } from '@/features/character/model/types.ts';
import { getEffectiveSpecial } from '@/features/character/implants.ts';
import { getStrengthInPowerArmor } from '@/features/item/powerArmor.ts';
import type { TraitId } from '@/features/character/feats/traits.ts';
import type { PerkId } from '@/features/character/feats/perks.ts';
import {
    getMaxSpecialValueModifier,
    getMinSpecialValueModifier,
    getSpecialAllocationPointsBonus,
} from '@/features/character/feats/rules.ts';
import {
    BASE_SPECIAL_MAX,
    BASE_SPECIAL_MIN,
    SPECIAL,
    type SpecialMap,
    type SpecialType,
} from '@/features/character/model/special.ts';

export function getMaxSpecialValues(
    origin: Origin,
    perks: PerkId[] = [],
    traits: TraitId[] = [],
): SpecialMap {
    return SPECIAL.reduce((values, special) => {
        values[special] =
            BASE_SPECIAL_MAX + getMaxSpecialValueModifier(special, perks, traits, origin);
        return values;
    }, {} as SpecialMap);
}

export function getMinSpecialValue(
    origin: Origin,
    special: SpecialType,
    perks: PerkId[] = [],
    traits: TraitId[] = [],
): number {
    return BASE_SPECIAL_MIN + getMinSpecialValueModifier(special, perks, traits, origin);
}

export function calculateSpecialPoints(
    special: SpecialMap,
    origin: Origin,
    perks: PerkId[],
    traits: TraitId[],
) {
    // Points can't go lower than 4 on all 7 special stats
    // Supermutants have 6 minimum in STR and END
    const baseSpecialSum = 7 * 4;
    const specialSum = Object.values(special).reduce((total, value) => total + value, 0);
    const usedPoints = specialSum - baseSpecialSum;
    return 12 + getSpecialAllocationPointsBonus(perks, traits, origin) - usedPoints;
}

/**
 * The SPECIAL the character uses (skill tests, melee damage, carry weight): the allocated values
 * with implants, and the worn Power Armor's STR.
 */
export function getSpecialInUse(raw: RawCharacter): SpecialMap {
    const special = getEffectiveSpecial(raw.special, raw.implants);
    return { ...special, strength: getStrengthInPowerArmor(raw.items, special.strength) };
}
