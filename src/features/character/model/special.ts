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

export function isCharacterSpecial(special: any): special is SpecialType {
    return SPECIAL.includes(special);
}
