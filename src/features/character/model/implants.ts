import type { SpecialType } from '@/features/character/model/special.ts';

/**
 * Implants (house rule, after the Fallout: New Vegas clinic): permanent upgrades bought for caps.
 * A character can have at most [base Endurance - 4] implants, one of each.
 */
export const IMPLANT_IDS = [
    'implantStrength',
    'implantPerception',
    'implantEndurance',
    'implantCharisma',
    'implantIntelligence',
    'implantAgility',
    'implantLuck',
    'implantSubDermalArmor',
    'implantMonocyteBreeder',
] as const;
export type ImplantId = (typeof IMPLANT_IDS)[number];

export interface ImplantDefinition {
    id: ImplantId;
    /** Price in caps */
    cost: number;
    /** SPECIAL raised by 1 */
    special?: SpecialType;
    /** Damage resistance added to every location (physical and energy) */
    damageResistance?: number;
}

export const IMPLANTS: readonly ImplantDefinition[] = [
    { id: 'implantStrength', cost: 1500, special: 'strength' },
    { id: 'implantPerception', cost: 1500, special: 'perception' },
    { id: 'implantEndurance', cost: 1500, special: 'endurance' },
    { id: 'implantCharisma', cost: 1500, special: 'charisma' },
    { id: 'implantIntelligence', cost: 1500, special: 'intelligence' },
    { id: 'implantAgility', cost: 1500, special: 'agility' },
    { id: 'implantLuck', cost: 1500, special: 'luck' },
    { id: 'implantSubDermalArmor', cost: 3000, damageResistance: 1 },
    // +1 HP per scene: applied by the player
    { id: 'implantMonocyteBreeder', cost: 4500 },
];

/** An implant cannot raise a SPECIAL above this value. */
export const IMPLANT_SPECIAL_CAP = 10;
