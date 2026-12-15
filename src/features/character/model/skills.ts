// SKILLS
import type { SpecialType } from '@/features/character/model/special.ts';

export const SKILLS = [
    'athletics',
    'barter',
    'bigGuns',
    'energyWeapons',
    'explosives',
    'lockpick',
    'medicine',
    'meleeWeapons',
    'pilot',
    'repair',
    'science',
    'smallGuns',
    'sneak',
    'speech',
    'survival',
    'throwing',
    'unarmed',
] as const;
export type SkillType = (typeof SKILLS)[number];

/** Skill rank maximum before origin, perk and trait limits. */
export const BASE_SKILL_MAX = 6;

export const isCharacterSkill = (val: any): val is SkillType => {
    return SKILLS.includes(val);
};
const _SKILL_TO_SPECIAL_MAP: Record<SkillType, SpecialType> = {
    athletics: 'strength',
    barter: 'charisma',
    bigGuns: 'endurance',
    energyWeapons: 'perception',
    explosives: 'perception',
    lockpick: 'perception',
    medicine: 'intelligence',
    meleeWeapons: 'strength',
    pilot: 'perception',
    repair: 'intelligence',
    science: 'intelligence',
    smallGuns: 'agility',
    sneak: 'agility',
    speech: 'charisma',
    survival: 'endurance',
    throwing: 'agility',
    unarmed: 'strength',
} as const;
export function getSpecialFromSkill(skill: SkillType): SpecialType {
    return _SKILL_TO_SPECIAL_MAP[skill];
}
