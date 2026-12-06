import { SPECIAL, type SpecialMap } from '@/features/character/model/special.ts';
import {
    IMPLANT_SPECIAL_CAP,
    IMPLANTS,
    type ImplantDefinition,
    type ImplantId,
} from '@/features/character/model/implants.ts';

export function getImplantDefinition(id: ImplantId): ImplantDefinition {
    return IMPLANTS.find(implant => implant.id === id)!;
}

/** SPECIAL with the implant bonuses. `special` is the allocated (saved) value. */
export function getEffectiveSpecial(special: SpecialMap, implants: readonly ImplantId[] = []) {
    const effective = { ...special };
    for (const id of new Set(implants)) {
        const stat = getImplantDefinition(id)?.special;
        if (stat) {
            effective[stat] += 1;
        }
    }
    return effective;
}

/** SPECIAL bonus of the implants, per stat (0 where none). */
export function getImplantSpecialBonus(implants: readonly ImplantId[] = []): SpecialMap {
    const zero = Object.fromEntries(SPECIAL.map(stat => [stat, 0])) as SpecialMap;
    return getEffectiveSpecial(zero, implants);
}

/** Damage resistance (physical and energy) the implants add to every location. */
export function getImplantDamageResistance(implants: readonly ImplantId[] = []): number {
    return [...new Set(implants)].reduce(
        (total, id) => total + (getImplantDefinition(id)?.damageResistance ?? 0),
        0,
    );
}

/**
 * How many implants a character can have: allocated Endurance - 4. Allocated Endurance includes
 * extra allocation points (Intense Training), not the Endurance implant.
 */
export function getMaxImplants(allocatedEndurance: number): number {
    return Math.max(0, allocatedEndurance - 4);
}

export type ImplantBlock = 'installed' | 'noSlots' | 'specialCap';

/**
 * Why an implant cannot be installed now, or null when it can.
 * `character.special` already includes the implants (the calculated view). `maxSpecial` is the
 * character's SPECIAL maximum (origin and feats); the cap is the lower of it and
 * IMPLANT_SPECIAL_CAP.
 */
export function getImplantBlock(
    implant: ImplantDefinition,
    character: {
        special: SpecialMap;
        implants: readonly ImplantId[];
        maxImplants: number;
    },
    maxSpecial: SpecialMap,
): ImplantBlock | null {
    if (character.implants.includes(implant.id)) {
        return 'installed';
    }
    if (character.implants.length >= character.maxImplants) {
        return 'noSlots';
    }
    if (implant.special) {
        const cap = Math.min(IMPLANT_SPECIAL_CAP, maxSpecial[implant.special]);
        if (character.special[implant.special] + 1 > cap) {
            return 'specialCap';
        }
    }
    return null;
}
