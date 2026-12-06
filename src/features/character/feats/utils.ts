import type { PerkId } from './perks.ts';
import type { TraitId } from './traits.ts';
import type { FeatApOption } from './types.ts';

export function hasFeat<T>(feats: T[], feat: T) {
    return feats.includes(feat);
}

export function featCount<T>(feats: T[], feat: T) {
    return feats.filter(f => f === feat).length;
}

export function hasPerk(input: PerkId[], perk: PerkId) {
    return hasFeat(input, perk);
}

export function perkRank(input: PerkId[], perk: PerkId) {
    return featCount(input, perk);
}

export function hasTrait(input: TraitId[], trait: TraitId) {
    return hasFeat(input, trait);
}

/** Options for spending 1 to `max` AP, where the result grows with the AP spent. */
export function apOptions(
    text: string,
    getValues: (ap: number) => Record<string, number>,
    max = 6,
): FeatApOption[] {
    return Array.from({ length: max }, (_, i) => ({ ap: i + 1, text, values: getValues(i + 1) }));
}
