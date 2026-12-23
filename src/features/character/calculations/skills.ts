import type { RawCharacter } from '@/features/character/model/types.ts';
import type { SpecialMap } from '@/features/character/model/special.ts';
import { SKILLS, type SkillType } from '@/features/character/model/skills.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import type { PerkId } from '@/features/character/feats/perks.ts';
import type { TraitId } from '@/features/character/feats/traits.ts';
import {
    getSkillMaxModifier,
    getSkillMaxValue,
    getSkillPointsBonus,
} from '@/features/character/feats/rules.ts';

export function calculateSkills(
    raw: RawCharacter,
    specialties: SkillType[],
    origin: Origin,
    perks: PerkId[] = [],
    traits: TraitId[] = [],
) {
    return SKILLS.reduce(
        (skills, skillId) => {
            const baseValue = raw.skills[skillId];
            const hasSpecialty = specialties.includes(skillId);
            const skillValue = baseValue + (hasSpecialty ? 2 : 0);
            const skillMax =
                getSkillMaxValue(perks, traits, origin) +
                getSkillMaxModifier(skillId, hasSpecialty, perks, traits, origin);
            skills[skillId] = Math.min(skillValue, skillMax);
            return skills;
        },
        {} as Record<SkillType, number>,
    );
}

export function calculateSkillPoints(
    special: SpecialMap,
    skills: Record<SkillType, number>,
    specialties: SkillType[],
    level: number,
    perks: PerkId[],
    traits: TraitId[] = [],
    origin?: Origin,
) {
    const skillSum =
        Object.values(skills).reduce((total, value) => total + value, 0) - specialties.length * 2;
    return (
        9 +
        special.intelligence +
        (level - 1) +
        getSkillPointsBonus(perks, traits, origin) -
        skillSum
    );
}
