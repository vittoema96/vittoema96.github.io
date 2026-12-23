import type { BodyPart } from '@/features/item/types.ts';

/**
 * Dice utility functions
 * Centralized logic for dice rolling and state management
 */

export interface DiceState {
    classes: (string | null)[];
    active: boolean[];
    rerolled: boolean[];
}

/**
 * Roll a random d20 for hit location
 */
export const rollD20 = (): number => {
    return Math.floor(Math.random() * 20) + 1;
};

/**
 * Creature type for hit location mapping
 */
export type CreatureType = 'humanoid' | 'mrHandy' | 'securitron';

/**
 * Get hit location from a d20 roll based on creature type
 * @param roll - The d20 roll result (1-20)
 * @param creatureType - The type of creature being hit
 * @returns The body part hit
 */
export const getHitLocationFromRoll = (roll: number, creatureType: CreatureType): string => {
    // Humanoid hit location table (d20)
    // 1-2: Head
    // 3-8: Torso
    // 9-11: Left Arm
    // 12-14: Right Arm
    // 15-17: Left Leg
    // 18-20: Right Leg

    if (creatureType === 'humanoid') {
        if (roll <= 2) {
            return 'head';
        }
        if (roll <= 8) {
            return 'torso';
        }
        if (roll <= 11) {
            return 'leftArm';
        }
        if (roll <= 14) {
            return 'rightArm';
        }
        if (roll <= 17) {
            return 'leftLeg';
        }
        return 'rightLeg';
    }
    if (creatureType === 'mrHandy') {
        if (roll <= 2) {
            return 'robotPartOptics';
        }
        if (roll <= 8) {
            return 'robotPartBody';
        }
        if (roll <= 11) {
            return 'robotPartArm1';
        }
        if (roll <= 14) {
            return 'robotPartArm2';
        }
        if (roll <= 17) {
            return 'robotPartArm3';
        }
        return 'robotPartThrusters';
    }
    if (creatureType === 'securitron') {
        // Securitron table (Settlers DLC): no legs, a single wheel
        if (roll <= 2) {
            return 'head';
        }
        if (roll <= 11) {
            return 'torso';
        }
        if (roll <= 14) {
            return 'leftArm';
        }
        if (roll <= 17) {
            return 'rightArm';
        }
        return 'robotPartWheel';
    }

    return 'torso'; // Fallback
};

/** Humanoid locations on the other tables: the same rows of the d20 (a wheel for the legs). */
const EQUIVALENT_LOCATIONS: Record<
    Exclude<CreatureType, 'humanoid'>,
    Partial<Record<BodyPart, string>>
> = {
    mrHandy: {
        head: 'robotPartOptics',
        torso: 'robotPartBody',
        leftArm: 'robotPartArm1',
        rightArm: 'robotPartArm2',
        leftLeg: 'robotPartArm3',
        rightLeg: 'robotPartThrusters',
    },
    securitron: { leftLeg: 'robotPartWheel', rightLeg: 'robotPartWheel' },
};

/** The location the player chose before the attack, on the table of the creature that was hit. */
export const getChosenHitLocation = (location: BodyPart, creatureType: CreatureType): string =>
    creatureType === 'humanoid'
        ? location
        : (EQUIVALENT_LOCATIONS[creatureType][location] ?? location);
