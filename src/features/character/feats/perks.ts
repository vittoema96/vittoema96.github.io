import { RawCharacter } from '@/features/character/model/types.ts';
import { perks } from '@/data/index.ts';
import { SPECIAL, SpecialMap, SpecialType } from '@/features/character/model/special.ts';
import perksJson from '@/data/perks.json';
import type { Origin } from '@/features/character/origins/types.ts';
import { getOriginById } from '@/features/character/origins/registry.ts';
import { getFixedTraits } from '@/features/character/feats/traits.ts';
import { hasRadiationImmunity } from '@/features/character/feats/rules.ts';
import { getEffectiveSpecial } from '@/features/character/implants.ts';

type PerkRequirementKey = SpecialType | 'level';

/** Requirements beyond SPECIAL and level, written in REQUISITES as `"notRobot": true`. */
export const PERK_FLAG_REQUIREMENTS = [
    'notRobot',
    'notGhoul',
    'notRadiationImmune',
    'noCompanion',
    'rarePerk',
] as const;
export type PerkFlagRequirement = (typeof PERK_FLAG_REQUIREMENTS)[number];

export type PerkRequirements = Partial<Record<PerkRequirementKey, number>> &
    Partial<Record<PerkFlagRequirement, boolean>>;
export type PerkId = keyof typeof perksJson;
export type PerkData = {
    ID: PerkId;
    REQUISITES: PerkRequirements;
} & (
    | {
          TIER: 1;
          LEVEL_REQ_INCREASE: null;
      }
    | {
          TIER: number;
          LEVEL_REQ_INCREASE: number;
      }
);

/** Radiation immunity granted by the origin itself or by its fixed traits. */
function hasOriginRadiationImmunity(origin: Origin): boolean {
    // TODO Verify that radiation immunity only ever comes from the origin and its fixed traits
    //  (true as of 2026-11-28). If a perk or a selectable trait ever grants it, this check misses it.
    return hasRadiationImmunity([], getFixedTraits(origin.id), origin);
}

/**
 * Flag requirements of `perk` that the character does not meet.
 * `noCompanion` is only checked when `hasCompanion` is given, i.e. when the perk is being taken:
 * a companion gained later does not switch an owned perk off.
 * `rarePerk` is met once a rare book unlocked the perk (`unlockedRarePerks`).
 */
export function getUnmetPerkFlags(
    perk: PerkId,
    origin: Origin,
    hasCompanion?: boolean,
    unlockedRarePerks: readonly PerkId[] = [],
): PerkFlagRequirement[] {
    const requisites = (perks[perk]?.REQUISITES ?? {}) as PerkRequirements;
    return PERK_FLAG_REQUIREMENTS.filter(flag => {
        if (!requisites[flag]) {
            return false;
        }
        switch (flag) {
            case 'notRobot':
                return origin.isRobot;
            case 'notGhoul':
                return origin.id === 'ghoul';
            case 'notRadiationImmune':
                return hasOriginRadiationImmunity(origin);
            case 'noCompanion':
                return hasCompanion === true;
            case 'rarePerk':
                return !unlockedRarePerks.includes(perk);
        }
    });
}

/** Level and SPECIAL a perk needs at a rank (1 for the first copy, 2 for the second, …). */
export function getPerkRankRequirements(
    perk: PerkId,
    rank: number,
): { level: number } & SpecialMap {
    const perkData = perks[perk]!;
    const requisites = perkData.REQUISITES as PerkRequirements;
    return {
        level:
            (Number(requisites.level) || 0) +
            (Number(perkData.LEVEL_REQ_INCREASE) || 0) * (rank - 1),
        ...(Object.fromEntries(
            SPECIAL.map(stat => [stat, Number(requisites[stat]) || 0]),
        ) as SpecialMap),
    };
}

/** Whether a level and SPECIAL meet a perk's requirements at a rank (flags not included). */
export function meetsPerkRankRequirements(
    perk: PerkId,
    rank: number,
    level: number,
    special: SpecialMap,
): boolean {
    const requirements = getPerkRankRequirements(perk, rank);
    return (
        requirements.level <= level && SPECIAL.every(stat => special[stat] >= requirements[stat])
    );
}

function filterPerks(
    perkList: PerkId[],
    level: number,
    special: SpecialMap,
    origin: Origin,
    unlockedRarePerks: readonly PerkId[],
) {
    // Each copy of a perk is one rank: the n-th copy checks the level requirement of rank n,
    // so a level that is too low only drops the ranks above it.
    const seen: Partial<Record<PerkId, number>> = {};

    return perkList.filter(perk => {
        const rank = (seen[perk] = (seen[perk] ?? 0) + 1);
        return (
            meetsPerkRankRequirements(perk, rank, level, special) &&
            getUnmetPerkFlags(perk, origin, undefined, unlockedRarePerks).length === 0
        );
    });
}

export function calculatePerks(
    raw: Pick<RawCharacter, 'perks' | 'level' | 'special' | 'origin'> &
        Partial<Pick<RawCharacter, 'unlockedRarePerks' | 'implants'>>,
) {
    return filterPerks(
        raw.perks,
        raw.level,
        getEffectiveSpecial(raw.special, raw.implants),
        getOriginById(raw.origin),
        raw.unlockedRarePerks ?? [],
    );
}
