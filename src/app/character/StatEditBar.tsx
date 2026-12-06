import { useTranslation } from 'react-i18next';
import Stepper from '@/shared/ui/Stepper.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import { SpecialType } from '@/features/character/model/special.ts';
import { CompanionSpecialType } from '@/features/character/model/companion.ts';
import { SkillType } from '@/features/character/model/skills.ts';
import { StatSelection, useSkillEdit, useSpecialEdit } from '@/app/character/useStatEdit.ts';
import './StatEditBar.css';

/**
 * Edit mode: one stepper, pinned to the bottom of the tab, for the SPECIAL or skill last tapped.
 * Renders nothing until something is selected.
 */
function StatEditBar({ selection }: Readonly<{ selection: StatSelection }>) {
    if (!selection) {
        return null;
    }
    return (
        <div className="stat-edit-bar">
            {selection.kind === 'special' ? (
                <SpecialStepper key={selection.id} statType={selection.id} />
            ) : (
                <SkillStepper key={selection.id} skillId={selection.id} />
            )}
        </div>
    );
}

function SpecialStepper({ statType }: Readonly<{ statType: SpecialType | CompanionSpecialType }>) {
    const { t } = useTranslation();
    const stat = useSpecialEdit(statType);
    return (
        <>
            <span className="stat-edit-bar__label">{t(statType)}</span>
            <Stepper
                label={t(statType)}
                value={stat.allocated}
                min={stat.minAllocated}
                max={stat.maxAllocated}
                display={
                    stat.implantBonus > 0 ? `${stat.allocated}+${stat.implantBonus}` : undefined
                }
                suffix={`/ ${stat.maxValue}`}
                onChange={(_, delta) => stat.step(delta)}
            />
        </>
    );
}

function SkillStepper({ skillId }: Readonly<{ skillId: SkillType }>) {
    const { t } = useTranslation();
    const skill = useSkillEdit(skillId);
    return (
        <>
            <span className="stat-edit-bar__label">{t(skillId)}</span>
            <Stepper
                label={t(skillId)}
                value={skill.base}
                min={0}
                max={skill.maxBase}
                display={
                    skill.specialtyBonus > 0 ? `${skill.base}+${skill.specialtyBonus}` : undefined
                }
                suffix={`/ ${skill.skillMax}`}
                onChange={(_, delta) => skill.step(delta)}
            />
            <IconButton
                label={t('specialty')}
                aria-pressed={skill.hasSpecialty}
                className={`stat-edit-bar__specialty${skill.hasSpecialty ? ' is-on' : ''}`}
                onClick={skill.toggleSpecialty}
            >
                <span className="themed-svg" data-icon="vaultboy" />
            </IconButton>
        </>
    );
}

export default StatEditBar;
