import { useTranslation } from 'react-i18next';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { FitText } from '@/shared/ui/FitText.tsx';
import { getSpecialFromSkill, SkillType } from '@/features/character/model/skills.ts';
import { useSkillEdit } from '@/app/character/useStatEdit.ts';

interface SkillProps {
    skillId: SkillType;
    isEditing: boolean;
    /** Edit mode: this skill is the one the stepper bar changes */
    selected?: boolean;
    /** Edit mode: tapping the skill selects it for the stepper bar */
    onSelect?: (() => void) | undefined;
}

function Skill({ skillId, isEditing, selected = false, onSelect }: Readonly<SkillProps>) {
    const { t } = useTranslation();
    const { showD20Popup } = usePopup();
    const { character } = useCharacter();

    // Derived values - recalculated when character changes
    const specialName = getSpecialFromSkill(skillId);
    const { base, specialtyBonus, skillMax, hasSpecialty, toggleSpecialty } = useSkillEdit(skillId);

    // Out of edit mode a tap rolls; in edit mode it selects the skill for the stepper bar
    const onSkillClick = () => {
        if (!isEditing) {
            showD20Popup({ skillId: skillId });
            return;
        }
        onSelect?.();
    };

    // Handle specialty checkbox changes
    // In edit mode the cell's mark toggles the specialty too (same as the stepper bar)
    const onSpecialtyChange = () => {
        if (!isEditing) {
            showD20Popup({ skillId: skillId });
            return;
        }
        toggleSpecialty();
    };
    let valueText;
    if (isEditing) {
        valueText = `${base}${specialtyBonus ? `+${specialtyBonus}` : ''}/${skillMax}`;
    } else {
        valueText = character.skills[skillId];
    }

    return (
        <button
            className={`row skill${isEditing && selected ? ' is-selected' : ''}`}
            onClick={onSkillClick}
            aria-pressed={isEditing ? selected : undefined}
        >
            <div className="stack skill__name">
                <FitText minSize={1} maxSize={15} wrap={isEditing}>
                    {t(skillId)}
                </FitText>
                <span className="skill__special">
                    <i>[{t(specialName)}]</i>
                </span>
            </div>

            <span className={`skill__value${isEditing ? ' skill__value--editing' : ''}`}>
                {valueText}
            </span>
            <input
                type="checkbox"
                disabled={!isEditing}
                checked={hasSpecialty}
                onClick={e => e.stopPropagation()}
                onChange={onSpecialtyChange}
                className="themed-svg skill__specialty"
                data-icon="vaultboy"
            />
        </button>
    );
}

export default Skill;
