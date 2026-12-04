import type { RawCharacter } from '@/features/character/model/types.ts';
import { getOriginById } from '../origins/registry.ts';
import { calculatePerks } from './perks.ts';
import { calculateTraits } from './traits.ts';

/**
 * The effective feat selection of a saved character: its origin, the perks whose requirements
 * are met (one entry per rank) and the traits valid for the origin, fixed ones included.
 */
export function getFeatSelection(
    save: Pick<RawCharacter, 'origin' | 'perks' | 'traits' | 'level' | 'special'> &
        Partial<Pick<RawCharacter, 'unlockedRarePerks'>>,
) {
    const origin = getOriginById(save.origin);
    return { origin, perks: calculatePerks(save), traits: calculateTraits(save, origin) };
}
