import { useCharacter } from '@/app/character/CharacterContext.tsx';
import {
    getMaxSpecialValues,
    getMinSpecialValue,
} from '@/features/character/calculations/special.ts';
import { isCharacterSpecial, SpecialType } from '@/features/character/model/special.ts';
import { CompanionSpecialType } from '@/features/character/model/companion.ts';
import { SkillType } from '@/features/character/model/skills.ts';
import { COMPANION_TYPES } from '@/features/character/companions.ts';
import { updateCompanion } from '@/features/character/save/companion.ts';
import { getImplantSpecialBonus } from '@/features/character/implants.ts';
import { getSkillMaxModifier, getSkillMaxValue } from '@/features/character/feats/rules.ts';

/** What the edit-mode stepper is changing (see StatEditBar) */
export type StatSelection =
    | { kind: 'special'; id: SpecialType | CompanionSpecialType }
    | { kind: 'skill'; id: SkillType }
    | null;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * A SPECIAL (or companion BODY/MIND) as edit mode sees it: the shown value includes implants,
 * the allocated (saved) one does not. step() writes from the latest save, never a snapshot.
 */
export function useSpecialEdit(statType: SpecialType | CompanionSpecialType) {
    const { character, rawCharacter, updateCharacter } = useCharacter();

    let value: number;
    let allocated: number;
    let maxValue: number;
    let minValue: number;
    let implantBonus = 0;
    let isLowered = false;
    if (isCharacterSpecial(statType)) {
        // Shown value: with implants, Power Armor and trait penalties (Hoarder). Editing works on
        // the saved value.
        value = character.effectiveSpecial[statType];
        isLowered = value < character.special[statType];
        allocated = rawCharacter.special[statType];
        implantBonus = getImplantSpecialBonus(character.implants)[statType];
        maxValue = getMaxSpecialValues(character.origin, character.perks, character.traits)[
            statType
        ];
        minValue = getMinSpecialValue(
            character.origin,
            statType,
            character.perks,
            character.traits,
        );
    } else {
        const companion = character.companion!;
        value = companion.special[statType];
        allocated = value;
        maxValue = 10;
        minValue = COMPANION_TYPES[companion.type].special[statType];
    }

    const step = (delta: number) => {
        if (isCharacterSpecial(statType)) {
            updateCharacter(prev => {
                const next = clamp(
                    prev.special[statType] + delta,
                    minValue,
                    maxValue - implantBonus,
                );
                return {
                    special: { [statType]: next },
                    // Lowering Luck lowers the current Luck with it
                    ...(statType === 'luck'
                        ? {
                              currentLuck: Math.min(
                                  prev.currentLuck ?? next + implantBonus,
                                  next + implantBonus,
                              ),
                          }
                        : {}),
                };
            });
        } else {
            updateCharacter(
                updateCompanion(character.companion!.type, current => ({
                    special: {
                        ...current.special,
                        [statType]: clamp(current.special[statType] + delta, minValue, maxValue),
                    },
                })),
            );
        }
    };

    return {
        value,
        isLowered,
        allocated,
        implantBonus,
        minAllocated: minValue,
        maxAllocated: maxValue - implantBonus,
        maxValue,
        step,
    };
}

/** A skill as edit mode sees it: the saved rank, plus 2 with the specialty. */
export function useSkillEdit(skillId: SkillType) {
    const { character, updateCharacter } = useCharacter();
    const hasSpecialty = character.specialties.includes(skillId);
    const specialtyBonus = hasSpecialty ? 2 : 0;
    const skillMax =
        getSkillMaxValue(character.perks, character.traits, character.origin) +
        getSkillMaxModifier(
            skillId,
            hasSpecialty,
            character.perks,
            character.traits,
            character.origin,
        );
    const base = character.skills[skillId] - specialtyBonus;
    const maxBase = skillMax - specialtyBonus;

    const step = (delta: number) => {
        updateCharacter(prev => ({
            skills: { [skillId]: clamp((prev.skills[skillId] ?? 0) + delta, 0, maxBase) },
        }));
    };

    // Specialty on/off, from the latest save
    const toggleSpecialty = () => {
        updateCharacter(prev => ({
            specialties: prev.specialties.includes(skillId)
                ? prev.specialties.filter(s => s !== skillId)
                : [...prev.specialties, skillId],
        }));
    };

    return { base, specialtyBonus, maxBase, skillMax, hasSpecialty, step, toggleSpecialty };
}
