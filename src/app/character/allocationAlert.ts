import type { Character } from '@/features/character/model/types.ts';
import { getCompanionAllocation } from '@/features/character/companions.ts';

/** warning: points left to assign; failure: more points used than available. */
export type AllocationAlert = 'warning' | 'failure' | undefined;

function alertOf(remaining: number[]): AllocationAlert {
    if (remaining.some(points => points < 0)) {
        return 'failure';
    }
    return remaining.some(points => points > 0) ? 'warning' : undefined;
}

/**
 * SPECIAL, skill and specialty points, and implants over the limit (STAT tab). Free implant slots
 * are not a warning: implants are optional.
 */
export function getStatAllocationAlert(character: Character): AllocationAlert {
    return alertOf([
        character.specialPoints,
        character.skillPoints,
        character.specialtyPoints.generic,
        ...character.specialtyPoints.bonus.map(bonus => bonus.remaining),
        Math.min(0, character.maxImplants - character.implants.length),
    ]);
}

/** BODY/MIND points and companion perk slots (COMPANION tab). */
export function getCompanionAllocationAlert(character: Character): AllocationAlert {
    if (!character.companion) {
        return undefined;
    }
    const { specialPoints, perkSlots } = getCompanionAllocation(
        character.companion,
        character.level,
    );
    return alertOf([specialPoints, perkSlots]);
}
