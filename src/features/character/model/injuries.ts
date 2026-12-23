import type { GenericBodyPart } from '@/features/item/types.ts';

/** Mr Handy's three arms: one location on the sheet, each injured on its own (hit table). */
export const MR_HANDY_ARMS = ['robotPartArm1', 'robotPartArm2', 'robotPartArm3'] as const;
export type MrHandyArm = (typeof MR_HANDY_ARMS)[number];

/** Where an injury can be: a body location, with Mr Handy's arms one by one. */
export type InjuryLocation = Exclude<GenericBodyPart, 'robotPartArms'> | MrHandyArm;

/**
 * An injury from a critical hit or from dropping to 0 HP (Corebook p.34). A treated injury (First
 * Aid, Stimpak) no longer imposes its penalty but is not healed: it can reopen. Healing removes it.
 * A location has at most one injury.
 */
export interface Injury {
    location: InjuryLocation;
    treated: boolean;
}

/** The four injury penalties. Robot parts use the human ones (Mr Handy hit location table). */
export type InjuryKind = 'head' | 'torso' | 'arm' | 'leg';

export const INJURY_KIND: Readonly<Record<InjuryLocation, InjuryKind>> = {
    head: 'head',
    torso: 'torso',
    leftArm: 'arm',
    rightArm: 'arm',
    leftLeg: 'leg',
    rightLeg: 'leg',
    robotPartOptics: 'head',
    robotPartBody: 'torso',
    robotPartArm1: 'arm',
    robotPartArm2: 'arm',
    robotPartArm3: 'arm',
    robotPartThrusters: 'leg',
    robotPartWheel: 'leg',
};

export const INJURY_LOCATIONS = Object.keys(INJURY_KIND) as [InjuryLocation, ...InjuryLocation[]];

/** The injury locations of one sheet location: Mr Handy's arms are three, the rest one. */
export function getInjuryLocations(part: GenericBodyPart): readonly InjuryLocation[] {
    return part === 'robotPartArms' ? MR_HANDY_ARMS : [part];
}
