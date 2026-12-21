import type { CharacterItem, CompanionId } from '@/features/character/model/types.ts';

export const COMPANION_SPECIAL = ['body', 'mind'] as const;
export type CompanionSpecialType = (typeof COMPANION_SPECIAL)[number];

export function isCompanionSpecial(special: any): special is CompanionSpecialType {
    return COMPANION_SPECIAL.includes(special);
}

export const COMPANION_SKILLS = ['melee', 'guns', 'other'] as const;
export type CompanionSkillType = (typeof COMPANION_SKILLS)[number];
export const isCompanionSkill = (val: any): val is CompanionSkillType => {
    return COMPANION_SKILLS.includes(val);
};

/** Creatures (companions included) always count Melee and Guns as Specialties (Corebook, Creatures). */
export const isCreatureSpecialty = (skill: string) => skill === 'melee' || skill === 'guns';
const _COMPANION_SKILL_TO_SPECIAL_MAP: Record<CompanionSkillType, CompanionSpecialType> = {
    melee: 'body', // Physical melee attacks use body
    guns: 'body', // Ranged attacks use body for coordination
    other: 'mind', // Technical/other skills use mind
} as const;

export function getSpecialFromSkillCompanion(skill: CompanionSkillType): CompanionSpecialType {
    return _COMPANION_SKILL_TO_SPECIAL_MAP[skill];
}

/**
 * Companion type definition with base stats and configuration
 * Structure mirrors Character but with companion-specific stat names
 */
export interface CompanionTypeDefinition {
    type: CompanionId;
    // Base SPECIAL (body/mind)
    special: Record<CompanionSpecialType, number>;
    // Base skills (melee/guns/other)
    skills: Record<CompanionSkillType, number>;
    // Derived stats
    maxHp: number;
    defense: number;
    // Damage Reduction by type
    dr: {
        physical: number;
        energy: number;
        radiation: number;
        poison: number;
    };
    // Default weapons
    items: (CharacterItem & { skill: CompanionSkillType })[];
}

export interface CompanionData extends CompanionTypeDefinition {
    name?: string | undefined;
    // Current HP
    currentHp: number;
    // Perks
    perks: string[];
}
