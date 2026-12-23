import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import ActiveEffectsDisplay from '@/app/character/ActiveEffectsDisplay.tsx';
import Skill from '@/app/character/Skill.tsx';
import DamageReductionDisplay from '@/app/character/DamageReductionDisplay.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { SPECIAL } from '@/features/character/model/special.ts';
import { CREATION_SKILL_MAX, SKILLS } from '@/features/character/model/skills.ts';
import StatGear from '@/app/character/StatGear.tsx';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import Button from '@/shared/ui/Button.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import {
    exceedsCreationSkillMax,
    getStatAllocationAlert,
} from '@/app/character/allocationAlert.ts';
import ImplantList from '@/app/character/ImplantList.tsx';
import StatEditBar from '@/app/character/StatEditBar.tsx';
import { StatSelection } from '@/app/character/useStatEdit.ts';

function StatTab() {
    const { t } = useTranslation();
    const [isEditing, setIsEditing] = useState(false);
    // Edit mode: the SPECIAL or skill the stepper bar changes
    const [selection, setSelection] = useState<StatSelection>(null);
    const toggleEditing = () => {
        setIsEditing(!isEditing);
        setSelection(null);
    };
    const isSelected = (kind: 'special' | 'skill', id: string) =>
        selection?.kind === kind && selection.id === id;
    // Tapping the selected stat again deselects it
    const select = (next: NonNullable<StatSelection>) =>
        setSelection(prev => (prev?.kind === next.kind && prev.id === next.id ? null : next));
    const { character, readOnly } = useCharacter();
    const { showNd6Popup, showNd20Popup } = usePopup();

    // THIS SHOULD BE THE CORRECT WAY TO HANDLE SORTING USING DIFFERENT LANGUAGES
    const sortedSkills = useMemo(() => sortByLocalizedLabel(Object.values(SKILLS), t), [t]);
    const specialPoints = character.specialPoints;
    const skillPoints = character.skillPoints;
    const specialtyPoints = character.specialtyPoints;
    const allocationAlert = getStatAllocationAlert(character);

    const bonusSpecialtyPoints = specialtyPoints.bonus.reduce((acc, b) => {
        acc += b.remaining;
        return acc;
    }, 0);

    const pointsClass = (points: number) =>
        [
            'row l-distributed',
            bonusSpecialtyPoints <= 0 && 'l-lastSmall',
            points < 0 && 'text-failure',
            points > 0 && 'text-warning',
        ]
            .filter(Boolean)
            .join(' ');

    return (
        <section className="tabContent">
            {/* SPECIAL Stats */}

            {isEditing && (
                <div className="inventory-list__controls stack">
                    <div className={pointsClass(specialPoints)}>
                        <span className="h4">{t('availableSpecial')}</span>
                        <span className="h4">{specialPoints}</span>
                    </div>
                    <div className={pointsClass(skillPoints)}>
                        <span className="h4">{t('availableSkillPoints')}</span>
                        <span className="h4">{skillPoints}</span>
                    </div>
                    {exceedsCreationSkillMax(character) && (
                        <span className="h5 text-warning">
                            {t('creationSkillMaxWarning', { max: CREATION_SKILL_MAX })}
                        </span>
                    )}
                    <div className={pointsClass(specialtyPoints.generic)}>
                        <span className="h4">{t('availableSpecialtyPoints')}</span>
                        <div className="stack no-gap">
                            <span className="h4">
                                {specialtyPoints.generic}
                                {bonusSpecialtyPoints > 0 ? ` (${t('any')})` : ''}
                            </span>
                            {specialtyPoints.bonus.map(b => {
                                if (b.remaining > 0) {
                                    return (
                                        <span key={b.skills.toString()} className="h5">
                                            {b.remaining} ({b.skills.map(s => t(s)).join(', ')})
                                        </span>
                                    );
                                }
                                return null;
                            })}
                        </div>
                    </div>
                </div>
            )}

            <div id="c-special">
                {SPECIAL.map(specialName => (
                    <StatGear
                        key={specialName}
                        statType={specialName}
                        isEditing={isEditing}
                        selected={isSelected('special', specialName)}
                        onSelect={() => select({ kind: 'special', id: specialName })}
                    />
                ))}
            </div>

            {/* Derived Stats */}
            <div className="row l-spaceEvenly">
                <div className="derived-stat">
                    <span>{t('defense')}</span>
                    <span>{character.defense}</span>
                </div>
                <div className="derived-stat">
                    <span>{t('initiative')}</span>
                    <span
                        className={
                            character.encumbrance?.cannotMove
                                ? 'text-failure'
                                : character.encumbrance
                                  ? 'text-warning'
                                  : ''
                        }
                    >
                        {character.initiative}
                    </span>
                </div>
                <div className="derived-stat">
                    <span>{t('meleeDamage')}</span>
                    <span>
                        {character.meleeDamage.toLocaleString(undefined, {
                            signDisplay: 'exceptZero',
                        })}
                    </span>
                </div>
            </div>

            {!isEditing && (
                <>
                    {/* Active Effects from Equipped Armor */}
                    <ActiveEffectsDisplay canAddEffects />

                    {/* Damage Reduction Display */}
                    <DamageReductionDisplay />
                </>
            )}

            {/* Skills Section */}
            {/* TODO: Could sort skills in different ways other than alphabetically */}
            <div>
                <SectionHeader
                    title={t('skills')}
                    actions={
                        <>
                            <IconButton
                                icon="fas fa-dice-d6 fa-lg"
                                label="Nd6"
                                onClick={() => showNd6Popup({ title: 'Nd6' })}
                            />
                            <IconButton
                                icon="fas fa-dice-d20 fa-lg"
                                label="Nd20"
                                onClick={() => showNd20Popup({ title: 'Nd20' })}
                            />
                        </>
                    }
                />
                <section className="skills-grid">
                    {sortedSkills.map(skillId => {
                        return (
                            <Skill
                                key={skillId}
                                skillId={skillId}
                                isEditing={isEditing}
                                selected={isSelected('skill', skillId)}
                                onSelect={() => select({ kind: 'skill', id: skillId })}
                            />
                        );
                    })}
                </section>
            </div>

            {/* Implants: only while editing */}
            {isEditing && <ImplantList />}

            {/* Edit Stats Button (not on a sheet the Overseer reads) */}
            {!readOnly && (
                <Button active={isEditing} onClick={toggleEditing}>
                    {!isEditing && allocationAlert && (
                        <i
                            className={`fas fa-triangle-exclamation text-${allocationAlert}`}
                            title={t(
                                allocationAlert === 'failure'
                                    ? 'overspentPoints'
                                    : 'unassignedPoints',
                            )}
                        />
                    )}{' '}
                    {isEditing ? t('stopEditing') : t('editStats')}
                </Button>
            )}

            {/* Last, so it pins over the tab's bottom edge */}
            {isEditing && <StatEditBar selection={selection} />}
        </section>
    );
}

export default StatTab;
