import type { CompanionId } from '@/features/character/model/types.ts';
import type {
    CompanionData,
    CompanionTypeDefinition,
} from '@/features/character/model/companion.ts';
import { defaultEyebot } from '@/features/character/feats/perks/perkRobotWrangler.ts';
import { defaultDog } from '@/features/character/feats/perks/perkDogmeat.ts';

/**
 * All companion type definitions
 */
export const COMPANION_TYPES: Record<CompanionId, CompanionTypeDefinition> = {
    eyebot: defaultEyebot,
    dog: defaultDog,
    // TODO move these definitions in their respective perk*.ts file
    mrHandy: {
        type: 'mrHandy',
        special: {
            body: 5,
            mind: 5,
        },
        skills: {
            melee: 2,
            guns: 2,
            other: 2,
        },
        maxHp: 10,
        defense: 2,
        dr: {
            physical: 3,
            energy: 3,
            radiation: Infinity,
            poison: Infinity,
        },
        items: [],
    },
    humanoid: {
        type: 'humanoid',
        special: {
            body: 5,
            mind: 5,
        },
        skills: {
            melee: 3,
            guns: 3,
            other: 2,
        },
        maxHp: 10,
        defense: 2,
        dr: {
            physical: 0,
            energy: 0,
            radiation: 0,
            poison: 0,
        },
        items: [],
    },
};

/**
 * Create a default companion data object from a companion type
 */
export function createDefaultCompanion(companionId: CompanionId): CompanionData {
    const data = COMPANION_TYPES[companionId];
    return {
        ...data,
        currentHp: data.maxHp,
        perks: [],
    };
}
