import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { capitalize } from '@/shared/utils/strings.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import IconButton from '@/shared/ui/IconButton.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import { PopupOutlet, PopupProvider, usePopup } from '@/app/shell/PopupContext.tsx';
import { ReadOnlyCharacterProvider } from '@/app/character/CharacterContext.tsx';
import { createCharacter } from '@/features/character/save/parseSave.ts';
import {
    createNpcPreset,
    getGrade,
    getDrZones,
    getNpcStats,
    NPC_DR_TYPES,
    parseEffect,
    type ArsenalEntry,
    type NpcDr,
    type NpcPreset,
} from '@/features/overseer/npc.ts';
import { SKILLS } from '@/features/character/model/skills.ts';
import { SPECIAL } from '@/features/character/model/special.ts';
import { newLibraryId, useCombatLibrary } from '@/app/overseer/combat/useCombatLibrary.ts';
import NpcRollPopup, { type NpcRollPopupProps } from '@/app/overseer/combat/NpcRollPopup.tsx';
import NpcPresetPopup, { type NpcPresetPopupProps } from '@/app/overseer/combat/NpcPresetPopup.tsx';
import ArsenalWeaponPopup, {
    type ArsenalWeaponPopupProps,
} from '@/app/overseer/combat/ArsenalWeaponPopup.tsx';
import { getWeaponLabel, resolveArsenalEntry } from '@/app/overseer/combat/weaponLabel.ts';

/**
 * Overseer → COMBAT. Its popups read a blank character, not the last one opened on the device:
 * weapon cards and mods show the weapon's own values, with no perk of a player.
 */
function CombatTab() {
    const [blank] = useState(createCharacter);
    return (
        <ReadOnlyCharacterProvider save={blank} readOnly={false}>
            <PopupProvider withOutlet>
                <CombatTabContent />
                <PopupOutlet />
            </PopupProvider>
        </ReadOnlyCharacterProvider>
    );
}

/**
 * The dice as on the STAT tab (N d6, N d20 and a Skill cell that stands for any skill test), the
 * arsenal of enemy weapons (tap one to attack with it) and the NPC presets (tap one to edit it,
 * its d20 to roll a test). On desktop the presets sit in a second column.
 */
function CombatTabContent() {
    const { t } = useTranslation();
    const { open, showNd20Popup, showNd6Popup, showConfirm, showModifyItemPopup, showAlert } =
        usePopup();
    const presets = useCombatLibrary(state => state.presets);
    const arsenal = useCombatLibrary(state => state.arsenal);
    const removeWeapon = useCombatLibrary(state => state.removeWeapon);
    const setWeaponMods = useCombatLibrary(state => state.setWeaponMods);

    const editEntry = (entry: ArsenalEntry) => {
        if ('custom' in entry) {
            editWeapon({ edit: entry });
            return;
        }
        showModifyItemPopup({
            characterItem: { id: entry.weaponId, quantity: 1, equipped: false, mods: entry.mods },
            onApply: mods => {
                if (!setWeaponMods(entry.key, mods)) {
                    showAlert(t('combatAlreadyInArsenal'));
                }
            },
        });
    };

    const roll = (props: Omit<NpcRollPopupProps, 'onClose'>) =>
        open<Omit<NpcRollPopupProps, 'onClose'>>(NpcRollPopup, props);
    const editPreset = (preset: NpcPreset, isSaved: boolean) =>
        open<Omit<NpcPresetPopupProps, 'onClose'>>(NpcPresetPopup, { preset, isSaved });
    const editWeapon = (props: Omit<ArsenalWeaponPopupProps, 'onClose'>) =>
        open<Omit<ArsenalWeaponPopupProps, 'onClose'>>(ArsenalWeaponPopup, props);

    return (
        <section className="tabContent combat-tab">
            <div className="combat-tab__column">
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
                <div className="skills-grid">
                    <AnySkillButton onClick={() => roll({})} />
                </div>

                <SectionHeader
                    title={t('combatArsenal')}
                    actions={
                        <IconButton
                            icon="fas fa-plus"
                            label={t('combatAddWeapon')}
                            onClick={() => editWeapon({})}
                        />
                    }
                />
                {arsenal.length === 0 && <p className="party-hint">{t('combatArsenalEmpty')}</p>}
                <div className="combat-arsenal">
                    {arsenal.map(entry => (
                        <ArsenalRow
                            key={entry.key}
                            entry={entry}
                            onAttack={weapon => roll({ weapon })}
                            onEdit={() => editEntry(entry)}
                            onRemove={() =>
                                showConfirm(t('combatConfirmRemoveWeapon'), () =>
                                    removeWeapon(entry.key),
                                )
                            }
                        />
                    ))}
                </div>
            </div>

            <div className="combat-tab__column">
                <SectionHeader
                    title={t('combatPresets')}
                    actions={
                        <IconButton
                            icon="fas fa-plus"
                            label={t('combatNewNpc')}
                            onClick={() => editPreset(createNpcPreset(newLibraryId()), false)}
                        />
                    }
                />
                {presets.length === 0 && <p className="party-hint">{t('combatPresetsEmpty')}</p>}
                <div className="combat-presets">
                    {presets.map(preset => (
                        <PresetCard
                            key={preset.id}
                            preset={preset}
                            onEdit={() => editPreset(preset, true)}
                            onRoll={() => roll({ presetId: preset.id })}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
}

/** A skill cell like the STAT tab's, standing for any skill: Skill [SPECIAL], value N. */
function AnySkillButton({ onClick }: Readonly<{ onClick: () => void }>) {
    const { t } = useTranslation();
    return (
        <button type="button" className="row skill" onClick={onClick} title={t('combatNpcTest')}>
            <div className="stack skill__name">
                {/* Placeholders, the same in every language: any skill, any attribute */}
                <span>Skill</span>
                <span className="skill__special">
                    <i>[SPECIAL]</i>
                </span>
            </div>
            <span className="skill__value">N</span>
            <input
                type="checkbox"
                disabled
                checked={false}
                readOnly
                className="themed-svg skill__specialty"
                data-icon="vaultboy"
                aria-hidden="true"
                tabIndex={-1}
            />
        </button>
    );
}

function ArsenalRow({
    entry,
    onAttack,
    onEdit,
    onRemove,
}: Readonly<{
    entry: ArsenalEntry;
    onAttack: (weapon: NonNullable<ReturnType<typeof resolveArsenalEntry>>) => void;
    onEdit: () => void;
    onRemove: () => void;
}>) {
    const { t } = useTranslation();
    const weapon = resolveArsenalEntry(entry);
    const trailing = (
        <>
            <IconButton icon="fas fa-wrench" label={t('modify')} onClick={onEdit} />
            <IconButton icon="fas fa-trash" label={t('delete')} onClick={onRemove} />
        </>
    );
    if (!weapon) {
        const remove = <IconButton icon="fas fa-trash" label={t('delete')} onClick={onRemove} />;
        return <ListRow title={t('combatUnknownWeapon')} disabled trailing={remove} />;
    }
    const effects = weapon.effects.map(raw => {
        const { effect, rating } = parseEffect(raw);
        return rating ? `${t(effect)} ${rating}` : t(effect);
    });
    const details = [
        `${weapon.damage} CD ${weapon.damageTypes.map(type => t(type)).join('/')}`,
        weapon.fireRate > 0 ? `${t('combatFireRateShort')} ${weapon.fireRate}` : null,
        ...effects,
    ].filter(Boolean);
    return (
        <ListRow
            lead={<i className="fas fa-crosshairs" aria-hidden="true" />}
            title={getWeaponLabel(weapon, t)}
            subtitle={details.join(' · ')}
            onSelect={() => onAttack(weapon)}
            trailing={trailing}
        />
    );
}

/** One preset: name, kind and grade, then HP, Initiative, Defense, DR and its attributes. */
function PresetCard({
    preset,
    onEdit,
    onRoll,
}: Readonly<{ preset: NpcPreset; onEdit: () => void; onRoll: () => void }>) {
    const { t } = useTranslation();
    const stats = getNpcStats(preset);
    const grade = getGrade(preset);
    const kindLine = [
        `${t('partyLevelShort')}. ${preset.level}`,
        t(`combatKind${capitalize(preset.kind)}`),
        grade === 'normal' ? null : t(`combatGrade${capitalize(grade)}`),
    ]
        .filter(Boolean)
        .join(' · ');
    const attributes =
        preset.kind === 'creature'
            ? [
                  `${t('body')} ${preset.body}`,
                  `${t('mind')} ${preset.mind}`,
                  `${t('melee')} ${preset.melee}`,
                  `${t('guns')} ${preset.guns ?? '–'}`,
                  `${t('other')} ${preset.other}`,
              ].join(' · ')
            : SPECIAL.map((s, index) => `${'SPECIAL'[index]}${preset.special[s]}`).join(' ');
    const skills =
        preset.kind === 'character'
            ? sortByLocalizedLabel(SKILLS, t)
                  .filter(s => (preset.skills[s] ?? 0) > 0 || preset.tags.includes(s))
                  .map(s => `${preset.tags.includes(s) ? '★' : ''}${t(s)} ${preset.skills[s] ?? 0}`)
                  .join(' · ')
            : '';
    const drText = (dr: NpcDr) =>
        NPC_DR_TYPES.filter(type => dr[type] > 0)
            .map(type => `${t(type)} ${dr[type]}`)
            .join(' · ') || '0';
    const zones = getDrZones(preset);

    return (
        <div className="combat-preset">
            <button type="button" className="combat-preset__main" onClick={onEdit}>
                <span className="combat-preset__top">
                    <span className="combat-preset__name">
                        {preset.name || t('combatUnnamedNpc')}
                    </span>
                    <span className="combat-preset__meta">{kindLine}</span>
                </span>
                <span className="combat-preset__stats">
                    <Stat label={t('hp')} value={stats.maxHp} />
                    <Stat label={t('overseerColInitiative')} value={stats.initiative} />
                    <Stat label={t('defense')} value={stats.defense} />
                    {stats.luckPoints > 0 && (
                        <Stat label={t('overseerColLuck')} value={stats.luckPoints} />
                    )}
                    {stats.meleeBonus > 0 && (
                        <Stat label={t('combatMeleeBonusShort')} value={`+${stats.meleeBonus}`} />
                    )}
                </span>
                <span className="combat-preset__line">{attributes}</span>
                {skills && <span className="combat-preset__line">{skills}</span>}
                <span className="combat-preset__line">
                    {t('combatDr')}
                    {zones.length > 0 && ` (${t('combatDrRest')})`}: {drText(preset.dr)}
                </span>
                {zones.map(zone => (
                    <span key={zone.locations.join()} className="combat-preset__line">
                        {t('combatDr')} ({zone.locations.map(l => t(l)).join(', ')}):{' '}
                        {drText(zone.dr)}
                    </span>
                ))}
                {preset.notes && <span className="combat-preset__notes">{preset.notes}</span>}
            </button>
            <IconButton
                icon="fas fa-dice-d20"
                label={t('combatNpcTest')}
                className="combat-preset__roll"
                onClick={onRoll}
            />
        </div>
    );
}

function Stat({ label, value }: Readonly<{ label: string; value: ReactNode }>) {
    return (
        <span className="combat-preset__stat-chip">
            <span className="overseer-roster__label">{label}</span>
            {value}
        </span>
    );
}

export default CombatTab;
