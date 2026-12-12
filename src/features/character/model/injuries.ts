import type { GenericBodyPart } from '@/features/item/types.ts';

/**
 * An injury from a critical hit or from dropping to 0 HP (Corebook p.34). A treated injury (First
 * Aid, Stimpak) no longer imposes its penalty but is not healed: it can reopen. Healing removes it.
 * A location has at most one injury.
 */
export interface Injury {
    location: GenericBodyPart;
    treated: boolean;
}

/** The four injury penalties. Robot parts use the human ones (Mr Handy hit location table). */
export type InjuryKind = 'head' | 'torso' | 'arm' | 'leg';

export const INJURY_KIND: Readonly<Record<GenericBodyPart, InjuryKind>> = {
    head: 'head',
    torso: 'torso',
    leftArm: 'arm',
    rightArm: 'arm',
    leftLeg: 'leg',
    rightLeg: 'leg',
    robotPartOptics: 'head',
    robotPartBody: 'torso',
    robotPartArms: 'arm',
    robotPartThrusters: 'leg',
};

export const INJURY_LOCATIONS = Object.keys(INJURY_KIND) as [GenericBodyPart, ...GenericBodyPart[]];
