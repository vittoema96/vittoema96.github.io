import type { CompanionId, RawCharacter } from '@/features/character/model/types.ts';
import type { CompanionData } from '@/features/character/model/companion.ts';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import type { CharacterUpdate } from '@/features/character/save/applyUpdate.ts';

type CompanionUpdate = Partial<Omit<CompanionData, 'type'>>;

/**
 * Builds an updater for one companion. Newly unlocked companions have derived defaults until
 * their first saved edit, which saves those defaults.
 */
export function updateCompanion(
    id: CompanionId,
    updates: CompanionUpdate | ((companion: CompanionData) => CompanionUpdate),
): (prev: RawCharacter) => CharacterUpdate {
    return prev => {
        const companion = prev.companions[id] ?? calculateCharacter(prev).companion;
        if (!companion || companion.type !== id) {
            throw new Error(`Cannot update missing companion: ${id}`);
        }
        const patch = typeof updates === 'function' ? updates(companion) : updates;
        return { companions: { [id]: { ...companion, ...patch } } };
    };
}
