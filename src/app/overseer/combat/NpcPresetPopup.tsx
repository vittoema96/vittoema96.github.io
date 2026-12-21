import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { capitalize } from '@/shared/utils/strings.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { SKILLS, type SkillType } from '@/features/character/model/skills.ts';
import { SPECIAL } from '@/features/character/model/special.ts';
import {
    getGrade,
    getGrades,
    getNpcRuleStats,
    NPC_DR_TYPES,
    NPC_KINDS,
    type NpcKind,
    type NpcPreset,
} from '@/features/overseer/npc.ts';
import { useCombatLibrary } from '@/app/overseer/combat/useCombatLibrary.ts';

export interface NpcPresetPopupProps {
    preset: NpcPreset;
    /** False for a preset not saved yet: no delete button. */
    isSaved: boolean;
    onClose: () => void;
}

/** A number input; empty means "follow the rules" (null) when `optional`. */
function NumberInput({
    id,
    value,
    placeholder,
    min = 0,
    max = 99,
    onChange,
}: Readonly<{
    id?: string;
    value: number | null;
    placeholder?: number;
    min?: number;
    max?: number;
    onChange: (value: number | null) => void;
}>) {
    return (
        <input
            id={id}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={value ?? ''}
            placeholder={placeholder === undefined ? undefined : String(placeholder)}
            onChange={e => {
                const raw = e.target.value;
                if (raw === '') {
                    onChange(null);
                    return;
                }
                const next = Math.trunc(Number(raw));
                if (Number.isFinite(next)) {
                    onChange(Math.min(max, Math.max(min, next)));
                }
            }}
        />
    );
}

/**
 * Creates or edits an NPC preset. HP, Initiative and Defense show the rules' value as a
 * placeholder: left empty they follow it, typed they override it.
 */
function NpcPresetPopup({ preset: initial, isSaved, onClose }: Readonly<NpcPresetPopupProps>) {
    const { t } = useTranslation();
    const { showConfirm } = usePopup();
    const savePreset = useCombatLibrary(state => state.savePreset);
    const deletePreset = useCombatLibrary(state => state.deletePreset);
    const [preset, setPreset] = useState(initial);
    const update = (patch: Partial<NpcPreset>) => setPreset(prev => ({ ...prev, ...patch }));
    const rules = getNpcRuleStats(preset);
    const isCreature = preset.kind === 'creature';

    const setSkill = (skill: SkillType, value: number) =>
        setPreset(prev => ({ ...prev, skills: { ...prev.skills, [skill]: value } }));
    const toggleTag = (skill: SkillType) =>
        setPreset(prev => ({
            ...prev,
            tags: prev.tags.includes(skill)
                ? prev.tags.filter(s => s !== skill)
                : [...prev.tags, skill],
        }));

    return (
        <BasePopup
            title={isSaved ? 'combatEditNpc' : 'combatNewNpc'}
            onClose={onClose}
            confirmLabel="save"
            onConfirm={() => {
                savePreset({ ...preset, name: preset.name.trim(), grade: getGrade(preset) });
                onClose();
            }}
            footerChildren={
                isSaved && (
                    <Button
                        variant="danger"
                        onClick={() =>
                            showConfirm(
                                t('combatConfirmDeleteNpc'),
                                () => {
                                    deletePreset(preset.id);
                                    onClose();
                                },
                                { danger: true },
                            )
                        }
                    >
                        {t('delete')}
                    </Button>
                )
            }
        >
            <FormGrid>
                <Field label={t('name')} htmlFor="npc-name">
                    <input
                        id="npc-name"
                        type="text"
                        value={preset.name}
                        maxLength={40}
                        onChange={e => update({ name: e.target.value })}
                    />
                </Field>
                <Field label={t('combatKind')} htmlFor="npc-kind">
                    <select
                        id="npc-kind"
                        value={preset.kind}
                        onChange={e => update({ kind: e.target.value as NpcKind })}
                    >
                        {NPC_KINDS.map(kind => (
                            <option key={kind} value={kind}>
                                {t(`combatKind${capitalize(kind)}`)}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label={t('combatGrade')} htmlFor="npc-grade">
                    <select
                        id="npc-grade"
                        value={getGrade(preset)}
                        onChange={e => update({ grade: e.target.value as NpcPreset['grade'] })}
                    >
                        {getGrades(preset.kind).map(grade => (
                            <option key={grade} value={grade}>
                                {t(`combatGrade${capitalize(grade)}`)}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label={t('level')} htmlFor="npc-level">
                    <NumberInput
                        id="npc-level"
                        value={preset.level}
                        max={99}
                        onChange={value => update({ level: value ?? 0 })}
                    />
                </Field>
            </FormGrid>

            <hr />

            {isCreature ? (
                <div className="combat-preset__grid">
                    {(['body', 'mind'] as const).map(attribute => (
                        <div key={attribute} className="combat-preset__stat">
                            <span>{t(attribute)}</span>
                            <Stepper
                                label={t(attribute)}
                                value={preset[attribute]}
                                min={1}
                                max={20}
                                onChange={value => update({ [attribute]: value })}
                            />
                        </div>
                    ))}
                    <div className="combat-preset__stat">
                        <span>{t('melee')}</span>
                        <Stepper
                            label={t('melee')}
                            value={preset.melee}
                            min={0}
                            max={9}
                            onChange={value => update({ melee: value })}
                        />
                    </div>
                    <div className="combat-preset__stat">
                        <span>{t('guns')}</span>
                        {/* -1 is "–": the creature has no ranged attacks */}
                        <Stepper
                            label={t('guns')}
                            value={preset.guns ?? -1}
                            min={-1}
                            max={9}
                            display={preset.guns ?? '–'}
                            onChange={value => update({ guns: value < 0 ? null : value })}
                        />
                    </div>
                    <div className="combat-preset__stat">
                        <span>{t('other')}</span>
                        <Stepper
                            label={t('other')}
                            value={preset.other}
                            min={0}
                            max={9}
                            onChange={value => update({ other: value })}
                        />
                    </div>
                </div>
            ) : (
                <>
                    <div className="combat-preset__special">
                        {SPECIAL.map(special => (
                            <label key={special} className="combat-preset__special-cell">
                                <span>{t(special).charAt(0)}</span>
                                <NumberInput
                                    value={preset.special[special]}
                                    min={1}
                                    max={20}
                                    onChange={value =>
                                        update({
                                            special: { ...preset.special, [special]: value ?? 1 },
                                        })
                                    }
                                />
                            </label>
                        ))}
                    </div>
                    <span className="u-font-s">{t('combatSkillsHint')}</span>
                    <div className="combat-preset__skills">
                        {SKILLS.map(skill => (
                            <div key={skill} className="combat-preset__skill">
                                <input
                                    type="checkbox"
                                    checked={preset.tags.includes(skill)}
                                    onChange={() => toggleTag(skill)}
                                    aria-label={`${t('combatTag')} ${t(skill)}`}
                                    title={t('combatTag')}
                                />
                                <span className="combat-preset__skill-name">{t(skill)}</span>
                                <NumberInput
                                    value={preset.skills[skill] ?? 0}
                                    max={9}
                                    onChange={value => setSkill(skill, value ?? 0)}
                                />
                            </div>
                        ))}
                    </div>
                </>
            )}

            <hr />

            <div className="combat-preset__derived">
                <label className="combat-preset__special-cell">
                    <span>{t('hp')}</span>
                    <NumberInput
                        value={preset.hp}
                        placeholder={rules.maxHp}
                        max={9999}
                        onChange={hp => update({ hp })}
                    />
                </label>
                <label className="combat-preset__special-cell">
                    <span>{t('initiative')}</span>
                    <NumberInput
                        value={preset.initiative}
                        placeholder={rules.initiative}
                        onChange={initiative => update({ initiative })}
                    />
                </label>
                <label className="combat-preset__special-cell">
                    <span>{t('defense')}</span>
                    <NumberInput
                        value={preset.defense}
                        placeholder={rules.defense}
                        max={9}
                        onChange={defense => update({ defense })}
                    />
                </label>
                {!isCreature && (
                    <div className="combat-preset__special-cell">
                        <span>{t('luck')}</span>
                        <span className="combat-preset__fixed">{rules.luckPoints}</span>
                    </div>
                )}
            </div>
            <span className="u-font-s">{t('combatDerivedHint')}</span>

            <div className="combat-preset__derived">
                {NPC_DR_TYPES.map(type => (
                    <label key={type} className="combat-preset__special-cell">
                        <span>
                            {t('combatDr')} {t(type)}
                        </span>
                        <NumberInput
                            value={preset.dr[type]}
                            onChange={value => update({ dr: { ...preset.dr, [type]: value ?? 0 } })}
                        />
                    </label>
                ))}
            </div>

            <Field label={t('combatNotes')} htmlFor="npc-notes" layout="stacked">
                <textarea
                    id="npc-notes"
                    rows={3}
                    value={preset.notes}
                    maxLength={1000}
                    onChange={e => update({ notes: e.target.value })}
                />
            </Field>
        </BasePopup>
    );
}

export default NpcPresetPopup;
