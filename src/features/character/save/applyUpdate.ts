import type { RawCharacter } from '@/features/character/model/types.ts';
import { RawCharacterSchema } from '@/features/character/save/saveFormat.ts';
import { normalize } from '@/features/character/save/normalize.ts';

/**
 * What the app sends to updateCharacter. Shallow, except `special`, `skills` and `companions`,
 * which merge one level; arrays (`items`) replace. Build item changes with the functions of
 * inventory/inventoryOps.ts on the latest state, never from `character.items` (the display list).
 * The presence of `currentHp` (even undefined) means "explicit HP edit".
 */
export type CharacterUpdate = Partial<Omit<RawCharacter, 'special' | 'skills' | 'saveVersion'>> & {
    special?: Partial<RawCharacter['special']>;
    skills?: Partial<RawCharacter['skills']>;
};

/**
 * The update transition: merge the patch, validate, normalise (with the HP policy).
 * Never mutates `prev`.
 */
export function applyUpdate(prev: RawCharacter, update: CharacterUpdate): RawCharacter {
    const validated = RawCharacterSchema.parse({
        ...prev,
        ...update,
        saveVersion: prev.saveVersion,
        special: { ...prev.special, ...update.special },
        skills: { ...prev.skills, ...update.skills },
        companions: { ...prev.companions, ...update.companions },
    });
    return normalize(validated, { prev, explicitHp: 'currentHp' in update });
}
