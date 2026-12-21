import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { capitalize } from '@/shared/utils/strings.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import Tag from '@/shared/ui/Tag.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { SKILLS, type SkillType } from '@/features/character/model/skills.ts';
import { SPECIAL } from '@/features/character/model/special.ts';
import {
    emptyDr,
    getGrade,
    getGrades,
    getNpcRuleStats,
    MAX_DR_ZONES,
    NPC_ANATOMIES,
    NPC_DR_TYPES,
    NPC_KINDS,
    NPC_LOCATIONS,
    type NpcAnatomy,
    type NpcDr,
    type NpcDrType,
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

/** Value an emptied SPECIAL field gets; other emptied fields get 0. */
const SPECIAL_FALLBACK = 4;

/**
 * A number input that can be emptied while typing. Empty means "follow the rules" (null) for the
 * optional fields; a field with `fallback` gets that value instead, and shows it once left.
 */
function NumberInput({
    id,
    value,
    placeholder,
    fallback,
    min = 0,
    max = 99,
    onChange,
}: Readonly<{
    id?: string;
    value: number | null;
    placeholder?: number | string;
    fallback?: number;
    min?: number;
    max?: number;
    onChange: (value: number | null) => void;
}>) {
    // True while a field with a fallback is empty: the value is the fallback, the field stays blank
    const [isBlank, setIsBlank] = useState(false);
    return (
        <input
            id={id}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={isBlank ? '' : (value ?? '')}
            placeholder={placeholder === undefined ? undefined : String(placeholder)}
            onBlur={() => setIsBlank(false)}
            onChange={e => {
                const raw = e.target.value;
                if (raw === '') {
                    setIsBlank(fallback !== undefined);
                    onChange(fallback ?? null);
                    return;
                }
                const next = Math.trunc(Number(raw));
                if (Number.isFinite(next)) {
                    setIsBlank(false);
                    onChange(Math.min(max, Math.max(min, next)));
                }
            }}
        />
    );
}

/** The four damage resistances of the whole body or of one zone. */
function DrInputs({
    dr,
    onChange,
}: Readonly<{ dr: NpcDr; onChange: (type: NpcDrType, value: number) => void }>) {
    const { t } = useTranslation();
    return (
        <div className="combat-preset__derived">
            {NPC_DR_TYPES.map(type => (
                <label key={type} className="combat-preset__special-cell">
                    <span>
                        {t('combatDr')} {t(type)}
                    </span>
                    <NumberInput
                        value={dr[type]}
                        fallback={0}
                        onChange={value => onChange(type, value ?? 0)}
                    />
                </label>
            ))}
        </div>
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

    const addZone = () =>
        setPreset(prev => ({
            ...prev,
            drZones: [...prev.drZones, { locations: [], dr: emptyDr() }],
        }));
    const removeZone = (index: number) =>
        setPreset(prev => ({ ...prev, drZones: prev.drZones.filter((_, i) => i !== index) }));
    const setZoneDr = (index: number, type: NpcDrType, value: number) =>
        setPreset(prev => ({
            ...prev,
            drZones: prev.drZones.map((zone, i) =>
                i === index ? { ...zone, dr: { ...zone.dr, [type]: value } } : zone,
            ),
        }));
    // A location belongs to one zone: choosing it here takes it out of the others
    const toggleZoneLocation = (index: number, location: string) =>
        setPreset(prev => ({
            ...prev,
            drZones: prev.drZones.map((zone, i) => {
                if (i === index) {
                    return {
                        ...zone,
                        locations: zone.locations.includes(location)
                            ? zone.locations.filter(l => l !== location)
                            : [...zone.locations, location],
                    };
                }
                return { ...zone, locations: zone.locations.filter(l => l !== location) };
            }),
        }));

    return (
        <BasePopup
            title={isSaved ? 'combatEditNpc' : 'combatNewNpc'}
            onClose={onClose}
            confirmLabel="save"
            onConfirm={() => {
                savePreset({
                    ...preset,
                    name: preset.name.trim(),
                    grade: getGrade(preset),
                    drZones: preset.drZones.filter(zone => zone.locations.length > 0),
                });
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
                        fallback={0}
                        onChange={value => update({ level: value ?? 0 })}
                    />
                </Field>
            </FormGrid>

            <hr />

            {isCreature ? (
                <>
                    <div className="combat-preset__special combat-preset__special--creature">
                        {(['body', 'mind'] as const).map(attribute => (
                            <label key={attribute} className="combat-preset__special-cell">
                                <span>{t(attribute)}</span>
                                <NumberInput
                                    value={preset[attribute]}
                                    min={1}
                                    max={20}
                                    fallback={SPECIAL_FALLBACK}
                                    onChange={value =>
                                        update({ [attribute]: value ?? SPECIAL_FALLBACK })
                                    }
                                />
                            </label>
                        ))}
                    </div>
                    <span className="u-font-s">{t('combatCreatureSkillsHint')}</span>
                    <div className="combat-preset__skills">
                        {sortByLocalizedLabel(['guns', 'melee', 'other'] as const, t).map(skill => (
                            <div
                                key={skill}
                                className="combat-preset__skill combat-preset__skill--untagged"
                            >
                                <span className="combat-preset__skill-name">{t(skill)}</span>
                                {skill === 'guns' ? (
                                    // Empty is "–": the creature has no ranged attacks
                                    <NumberInput
                                        value={preset.guns}
                                        placeholder="–"
                                        max={9}
                                        onChange={guns => update({ guns })}
                                    />
                                ) : (
                                    <NumberInput
                                        value={preset[skill]}
                                        max={9}
                                        fallback={0}
                                        onChange={value => update({ [skill]: value ?? 0 })}
                                    />
                                )}
                            </div>
                        ))}
                    </div>
                </>
            ) : (
                <>
                    <div className="combat-preset__special">
                        {SPECIAL.map((special, index) => (
                            <label key={special} className="combat-preset__special-cell">
                                <span title={t(special)}>{'SPECIAL'[index]}</span>
                                <NumberInput
                                    value={preset.special[special]}
                                    min={1}
                                    max={20}
                                    fallback={SPECIAL_FALLBACK}
                                    onChange={value =>
                                        setPreset(prev => ({
                                            ...prev,
                                            special: {
                                                ...prev.special,
                                                [special]: value ?? SPECIAL_FALLBACK,
                                            },
                                        }))
                                    }
                                />
                            </label>
                        ))}
                    </div>
                    <span className="u-font-s">{t('combatSkillsHint')}</span>
                    <div className="combat-preset__skills">
                        {sortByLocalizedLabel(SKILLS, t).map(skill => (
                            <div key={skill} className="combat-preset__skill">
                                <input
                                    type="checkbox"
                                    checked={preset.tags.includes(skill)}
                                    onChange={() => toggleTag(skill)}
                                    aria-label={`${t('specialty')} ${t(skill)}`}
                                    title={t('specialty')}
                                />
                                <span className="combat-preset__skill-name">{t(skill)}</span>
                                <NumberInput
                                    value={preset.skills[skill] ?? 0}
                                    max={9}
                                    fallback={0}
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

            <hr />

            <div className="row l-distributed l-lastSmall">
                <span>{t('combatHitLocations')}</span>
                <select
                    value={preset.anatomy}
                    onChange={e => update({ anatomy: e.target.value as NpcAnatomy })}
                    aria-label={t('combatHitLocations')}
                >
                    {NPC_ANATOMIES.map(anatomy => (
                        <option key={anatomy} value={anatomy}>
                            {t(anatomy)}
                        </option>
                    ))}
                </select>
            </div>
            <span className="u-font-s">
                {preset.drZones.length > 0 ? t('combatDrRest') : t('combatDrAll')}
            </span>
            <DrInputs
                dr={preset.dr}
                onChange={(type, value) =>
                    setPreset(prev => ({ ...prev, dr: { ...prev.dr, [type]: value } }))
                }
            />
            {preset.drZones.map((zone, index) => (
                // eslint-disable-next-line react/no-array-index-key -- zones have no id; a zone is its position
                <div key={index} className="combat-preset__zone">
                    <div className="row l-spaceBetween">
                        <span className="u-font-s">{t('combatDrZoneHint')}</span>
                        <IconButton
                            icon="fas fa-trash"
                            label={t('delete')}
                            onClick={() => removeZone(index)}
                        />
                    </div>
                    <div className="combat-arsenal__effects">
                        {NPC_LOCATIONS[preset.anatomy].map(location => (
                            <Tag
                                key={location}
                                isEmpty={!zone.locations.includes(location)}
                                onClick={() => toggleZoneLocation(index, location)}
                            >
                                {t(location)}
                            </Tag>
                        ))}
                    </div>
                    <DrInputs
                        dr={zone.dr}
                        onChange={(type, value) => setZoneDr(index, type, value)}
                    />
                </div>
            ))}
            {preset.drZones.length < MAX_DR_ZONES && (
                <Button onClick={addZone}>
                    <i className="fas fa-plus" aria-hidden="true" /> {t('combatDrAddZone')}
                </Button>
            )}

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
