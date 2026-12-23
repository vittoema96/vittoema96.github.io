import { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import StatGear from '@/app/character/StatGear.tsx';
import StatEditBar from '@/app/character/StatEditBar.tsx';
import { StatSelection } from '@/app/character/useStatEdit.ts';
import { getCompanionAllocationAlert } from '@/app/character/allocationAlert.ts';
import ItemCard from '@/app/inventory/cards/ItemCard.tsx';
import CompanionPerkList from '@/app/companion/CompanionPerkList.tsx';
import { CompanionId } from '@/features/character/model/types.ts';
import { COMPANION_TYPES, getCompanionAllocation } from '@/features/character/companions.ts';
import {
    COMPANION_SKILLS,
    CompanionSkillType,
    getSpecialFromSkillCompanion,
    isCreatureSpecialty,
} from '@/features/character/model/companion.ts';
import { updateCompanion } from '@/features/character/save/companion.ts';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { FitText } from '@/shared/ui/FitText.tsx';
import Button from '@/shared/ui/Button.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import './CompanionTab.css';

/**
 * Companion Tab: the companion's sheet with the parts of the other tabs. Name and type as in
 * DATA, BODY/MIND, derived values and skills as in STAT, attacks as INV cards, perks as in DATA.
 * Shown when the player has a companion.
 */
function CompanionTab() {
    const { t } = useTranslation();
    const { character, updateCharacter, readOnly } = useCharacter();
    const companion = character.companion!; // TODO better check for companion existence
    const [isEditing, setIsEditing] = useState(false);
    // Edit mode: BODY or MIND, changed by the stepper bar
    const [selection, setSelection] = useState<StatSelection>(null);

    // Local state for HP input (to allow empty string for deletion)
    const [hpInput, setHpInput] = useInputNumberState(companion.currentHp);

    // Update hpInput when companion.currentHp changes (e.g., when loading a character)
    useEffect(() => {
        setHpInput(companion.currentHp);
    }, [companion.currentHp, setHpInput]);

    const companionDefault = useMemo(() => COMPANION_TYPES[companion.type], [companion.type]);

    const bodyBonus = companion.special.body - companionDefault.special.body;
    const maxHp = companionDefault.maxHp + (character.level - 1) + bodyBonus;

    const remainingSpecialPoints = getCompanionAllocation(companion, character.level).specialPoints;
    const allocationAlert = getCompanionAllocationAlert(character);

    const toggleEditing = () => {
        setIsEditing(!isEditing);
        setSelection(null);
    };

    return (
        <section className="tabContent companion-tab">
            {/* Type and name (with HP), as the character's data in DATA */}
            <FormGrid>
                <Field label={t('type')} htmlFor="companion-type">
                    <select
                        id="companion-type"
                        value={companion.type}
                        onChange={e =>
                            updateCharacter({ activeCompanionId: e.target.value as CompanionId })
                        }
                    >
                        {sortByLocalizedLabel(Object.keys(character.companions), t).map(id => (
                            <option key={id} value={id}>
                                {t(id)}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label={t('name')} htmlFor="companion-name">
                    <input
                        id="companion-name"
                        type="text"
                        value={companion.name ?? ''}
                        onChange={e =>
                            updateCharacter(
                                updateCompanion(companion.type, { name: e.target.value }),
                            )
                        }
                        placeholder={t(companion.type)}
                    />
                    <label className="inline-control" htmlFor="companion-hp">
                        <span>{t('hp')}:</span>
                        <input
                            id="companion-hp"
                            type="number"
                            min="0"
                            value={hpInput}
                            disabled={readOnly}
                            onChange={e => {
                                const value = e.target.value;
                                // Allow empty string temporarily
                                if (value === '') {
                                    setHpInput('');
                                    return;
                                }
                                const numValue = Number(value);
                                if (!Number.isNaN(numValue) && numValue >= 0) {
                                    setHpInput(numValue);
                                    updateCharacter(
                                        updateCompanion(companion.type, {
                                            currentHp: numValue,
                                        }),
                                    );
                                }
                            }}
                            onBlur={() => {
                                // On blur, if empty or invalid, restore previous value
                                if (hpInput === '' || hpInput < 0) {
                                    setHpInput(companion.currentHp);
                                }
                            }}
                            className="companion-tab__hp-input"
                        />
                        <span>/{maxHp}</span>
                    </label>
                </Field>
            </FormGrid>

            {/* Available BODY/MIND points (only when editing) */}
            {isEditing && (
                <div className="inventory-list__controls stack">
                    <div
                        className={[
                            'row l-distributed l-lastSmall',
                            remainingSpecialPoints < 0 && 'text-failure',
                            remainingSpecialPoints > 0 && 'text-warning',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                    >
                        <span className="h4">{t('availableSpecial')}</span>
                        <span className="h4">{remainingSpecialPoints}</span>
                    </div>
                </div>
            )}

            {/* BODY/MIND */}
            <div id="c-special">
                {(['body', 'mind'] as const).map(statType => (
                    <StatGear
                        key={statType}
                        statType={statType}
                        isEditing={isEditing}
                        selected={selection?.id === statType}
                        onSelect={() =>
                            setSelection(prev =>
                                prev?.id === statType ? null : { kind: 'special', id: statType },
                            )
                        }
                    />
                ))}
            </div>

            {/* Derived values, as in STAT */}
            <div className="row l-spaceEvenly">
                <div className="derived-stat">
                    <span>{t('defense')}</span>
                    <span>{companionDefault.defense}</span>
                </div>
                <div className="derived-stat">
                    <span>{t('initiative')}</span>
                    <span>{character.initiative}</span>
                </div>
            </div>

            {!isEditing && <CompanionDamageReduction dr={companionDefault.dr} />}

            {/* Skills, as in STAT */}
            <div>
                <SectionHeader title={t('skills')} />
                <section className="skills-grid">
                    {COMPANION_SKILLS.map(skillId => (
                        <CompanionSkill
                            key={skillId}
                            skillId={skillId}
                            value={companion.skills[skillId]}
                            isEditing={isEditing}
                        />
                    ))}
                </section>
            </div>

            {/* Attacks, as INV weapon cards with the companion's own values */}
            {!isEditing && companion.items.length > 0 && (
                <div>
                    <SectionHeader title={t('attacks')} />
                    <div className="list">
                        {companion.items.map(attack => (
                            <ItemCard key={attack.id} characterItem={attack} roller="companion" />
                        ))}
                    </div>
                </div>
            )}

            {!isEditing && <CompanionPerkList />}

            {/* Edit Stats Button (not on a read-only sheet) */}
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

            {/* BODY/MIND stepper; last, so it pins over the tab's bottom edge */}
            {isEditing && <StatEditBar selection={selection} />}
        </section>
    );
}

/** One companion skill, drawn as a STAT skill: a tap rolls it on the companion's sheet. */
function CompanionSkill({
    skillId,
    value,
    isEditing,
}: Readonly<{ skillId: CompanionSkillType; value: number; isEditing: boolean }>) {
    const { t } = useTranslation();
    const { showD20Popup } = usePopup();

    return (
        <button
            className="row skill"
            onClick={() => {
                // Companion skills are not edited: in edit mode a tap does nothing
                if (!isEditing) {
                    showD20Popup({ skillId, roller: 'companion' });
                }
            }}
        >
            <div className="stack skill__name">
                <FitText minSize={1} maxSize={15}>
                    {t(skillId)}
                </FitText>
                <span className="skill__special">
                    <i>[{t(getSpecialFromSkillCompanion(skillId))}]</i>
                </span>
            </div>
            <span className="skill__value">{value}</span>
            {/* Melee and Guns are always Specialties for a creature: shown, never toggled */}
            <input
                type="checkbox"
                disabled
                checked={isCreatureSpecialty(skillId)}
                readOnly
                aria-label={t('specialty')}
                className="themed-svg skill__specialty"
                data-icon="vaultboy"
            />
        </button>
    );
}

const DR_TYPES = [
    { type: 'physical', icon: 'fa-shield-halved' },
    { type: 'energy', icon: 'fa-bolt' },
    { type: 'radiation', icon: 'fa-radiation' },
    { type: 'poison', icon: 'fa-skull-crossbones' },
] as const;

/** The companion's damage resistances (one for the whole body), drawn as a STAT location box. */
function CompanionDamageReduction({
    dr,
}: Readonly<{ dr: Record<(typeof DR_TYPES)[number]['type'], number> }>) {
    const { t } = useTranslation();
    return (
        <div className="companion-dr">
            <div className="companion-dr__title">{t('damageReductionFull')}</div>
            <div className="row no-gap">
                {DR_TYPES.map(({ type, icon }) => (
                    <div key={type} className="stack no-gap l-centered companion-dr__cell">
                        <i className={`fas ${icon} companion-dr__icon`} title={t(type)} />
                        <span className="companion-dr__value">
                            {dr[type] === Infinity ? (
                                <i
                                    className="fas fa-infinity"
                                    aria-label={t('immune')}
                                    title={t('immune')}
                                />
                            ) : (
                                dr[type]
                            )}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default CompanionTab;
