import { RawCharacter } from '@/features/character/model/types.ts';
import type { Origin, OriginId } from '@/features/character/origins/types.ts';
import { traits } from '@/data/index.ts';
import traitsJson from '@/data/traits.json';

export type TraitId = keyof typeof traitsJson;

// Trait data from CSV
export interface TraitData {
    ID: TraitId;
    ORIGINS: OriginId[];
    FIXED: boolean;
    /** Can be taken more than once (e.g. two identical Mr Handy arms). */
    REPEATABLE: boolean;
}

export function getFixedTraits(originId: OriginId): TraitId[] {
    if (originId) {
        return Object.values(traits)
            .filter(trait => {
                return trait.FIXED && trait.ORIGINS.includes(originId);
            })
            .map(trait => trait.ID as TraitId);
    } else {
        return [];
    }
}

function filterTraits(traitsList: TraitId[], originId: OriginId) {
    return traitsList.filter(trait => {
        return originId && traits[trait]?.ORIGINS.includes(originId);
    });
}

export function calculateTraits(raw: Pick<RawCharacter, 'traits'>, origin: Origin) {
    // Get fixed traits from database where FIXED === true AND ORIGINS includes current origin
    const fixedTraits = getFixedTraits(origin.id);

    // Filter user-selected traits to only include those valid for this origin
    const userTraits = filterTraits(raw.traits, origin.id);

    // Combine and deduplicate, keeping every copy of a repeatable trait
    const result: TraitId[] = [];
    for (const trait of [...fixedTraits, ...userTraits]) {
        if (!result.includes(trait) || traits[trait]?.REPEATABLE) {
            result.push(trait);
        }
    }
    return result;
}
