// SPECIAL
export const SPECIAL = [
    'strength',
    'perception',
    'endurance',
    'charisma',
    'intelligence',
    'agility',
    'luck',
] as const;
export type SpecialType = (typeof SPECIAL)[number];
export type SpecialMap = Record<SpecialType, number>;

/** SPECIAL limits before origin, perk and trait modifiers. */
export const BASE_SPECIAL_MIN = 4;
export const BASE_SPECIAL_MAX = 10;

export function isCharacterSpecial(special: any): special is SpecialType {
    return SPECIAL.includes(special);
}
