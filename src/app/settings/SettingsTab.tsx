import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    UISettingsManager,
    Theme,
    THEMES,
    DISPLAY_EFFECTS,
    type DisplayEffect,
    type Language,
    LANGUAGES,
    REGIONS,
    WEIGHT_UNITS,
    type WeightUnit,
} from '@/services/UISettingsManager.ts';
import { SoundManager } from '@/services/SoundManager.ts';
import { useSubTab } from '@/shared/hooks/useSubTab.ts';
import SubTabs from '@/shared/ui/SubTabs.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { changeLanguage } from '@/locales/i18n.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import { useMapRegion } from '@/app/map/useMapRegion.ts';
import PartyPanel from '@/app/party/PartyPanel.tsx';
import { announceLeaveFromSlot } from '@/features/party/groupLeaves.ts';
import { fromImportFile, toExportFile } from '@/features/character/save/characterFile.ts';
import type { QuarantinedSave } from '@/features/character/save/slotRepository.ts';
import Button, { buttonClassName } from '@/shared/ui/Button.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';

const useDisplayEffectsState = () => {
    const [displayEffects, setDisplayEffects] = useState<DisplayEffect>(() =>
        UISettingsManager.getCurrentDisplayEffect(),
    );

    useEffect(() => {
        UISettingsManager.setDisplayEffect(displayEffects);
    }, [displayEffects]);

    return [displayEffects, setDisplayEffects] as const;
};

const SUBTABS = ['characters', 'system', 'party'] as const;

/** Opens a new GitHub issue. No character data is sent: the link carries no parameters. */
const BUG_REPORT_URL = 'https://github.com/vittoema96/vittoema96.github.io/issues/new';
type SettingsSubTab = (typeof SUBTABS)[number];

function SettingsTab() {
    const [activeSubTab, selectSubTab] = useSubTab<SettingsSubTab>('characters');
    const { t } = useTranslation();

    const [currentTheme, setCurrentTheme] = useState(UISettingsManager.getCurrentTheme);
    const [currentLanguage, setCurrentLanguage] = useState(UISettingsManager.getCurrentLanguage);
    const [currentWeightUnit, setCurrentWeightUnit] = useState(
        UISettingsManager.getCurrentWeightUnit,
    );
    const [soundEnabled, setSoundEnabled] = useState(UISettingsManager.getSoundEnabled);
    const currentRegion = useMapRegion();
    const [displayEffects, setDisplayEffects] = useDisplayEffectsState();

    const { showAlert, showConfirm } = usePopup();

    // Read clean store actions and state from Context
    const {
        setActiveSlot,
        activeSlot,
        slots,
        deleteSlot,
        importSlot,
        quarantined,
        removeQuarantined,
        resetAll,
    } = useCharacter();

    /** Fired when user changes Language in selector */
    const handleLanguageChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newLang = e.target.value as Language;
        await changeLanguage(newLang);
        setCurrentLanguage(newLang);
    };

    /** Fired when user changes Theme in selector */
    const handleThemeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newTheme = e.target.value as Theme;
        setCurrentTheme(UISettingsManager.setTheme(newTheme));
    };

    const handleRegionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newRegion = e.target.value;
        if (UISettingsManager.isRegion(newRegion)) {
            UISettingsManager.setRegion(newRegion);
        }
    };

    const handleWeightUnitChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newUnit = e.target.value as WeightUnit;
        setCurrentWeightUnit(UISettingsManager.setWeightUnit(newUnit));
    };

    const handleSoundChange = (enabled: boolean) => {
        setSoundEnabled(UISettingsManager.setSoundEnabled(enabled));
        // Plays only when turned on: confirms that sound works.
        SoundManager.play('confirm');
    };

    /** Delete a character from a slot using Zustand store action */
    const handleDeleteSlot = (slotIndex: number) => {
        const slot = slots[slotIndex];
        const characterName = slot?.name || `Slot ${slotIndex + 1}`;

        showConfirm(
            `${t('confirmDeleteCharacter')}\n${t('name')}: ${characterName}`,
            () => {
                // A deleted character must not stay listed as a group member.
                if (slot) {
                    void announceLeaveFromSlot(slot);
                }
                deleteSlot(slotIndex);
            },
            { danger: true },
        );
    };

    /** Export a character from a specific slot */
    const handleExportSlot = (slotIndex: number) => {
        const character = slots[slotIndex];
        if (!character) {
            showAlert(t('noCharacterInSlot'));
            return;
        }
        const { fileName, json } = toExportFile(character);
        downloadJson(fileName, json);
    };

    /** Import a character to a specific slot */
    const handleImportToSlot = (slotIndex: number, file: File) => {
        file.text()
            .then(text => {
                importSlot(slotIndex, fromImportFile(text));
                showAlert(t('characterImportSuccess'));
            })
            .catch(err => {
                showAlert(`${t('importFailed')}: ${err.message}`);
            });
    };

    /** Saves the original data of an unreadable save, exactly as it was stored. */
    const handleExportQuarantined = (entry: QuarantinedSave) => {
        downloadJson(`unreadable_save_${entry.quarantinedAt.split('T')[0]}.json`, entry.raw);
    };

    const handleDeleteQuarantined = (entry: QuarantinedSave) => {
        showConfirm(t('confirmDeleteUnreadableSave'), () => removeQuarantined(entry.key), {
            danger: true,
        });
    };

    /** Fired when user clicks Reset Memory */
    const handleResetMemory = () => {
        showConfirm(
            t('confirmDeleteCharacter'),
            () => {
                resetAll();
                // Reload page to re-initialize clean default application state
                window.location.reload();
            },
            { danger: true },
        );
    };

    return (
        <section className="tabContent">
            <SubTabs
                tabs={SUBTABS.map(id => ({ id, label: t(id) }))}
                active={activeSubTab}
                onSelect={selectSubTab}
            />

            {activeSubTab === 'characters' && (
                <>
                    {quarantined.length > 0 && (
                        <fieldset className="stack">
                            <legend>{t('unreadableSaves')}</legend>
                            <span className="h5">{t('unreadableSavesInfo')}</span>
                            {quarantined.map(entry => (
                                <div key={entry.key} className="row">
                                    <div className="stack no-gap u-flex-grow">
                                        <span className="h4">
                                            {entry.slot === null
                                                ? t('unreadableSaveAllSlots')
                                                : t('unreadableSaveSlot', { slot: entry.slot + 1 })}
                                        </span>
                                        <span className="h5">
                                            {new Date(entry.quarantinedAt).toLocaleString()}
                                        </span>
                                        <span className="h5">{entry.reason}</span>
                                    </div>
                                    <IconButton
                                        icon="fas fa-download"
                                        label={t('export')}
                                        onClick={() => handleExportQuarantined(entry)}
                                    />
                                    <IconButton
                                        variant="danger"
                                        icon="fas fa-trash"
                                        label={t('delete')}
                                        onClick={() => handleDeleteQuarantined(entry)}
                                    />
                                </div>
                            ))}
                        </fieldset>
                    )}

                    {/* Character Slots Management */}
                    <div className="list">
                        {slots.map((slot, index) => (
                            <ListRow
                                key={index}
                                selected={activeSlot === index}
                                selectRole="radio"
                                onSelect={() => setActiveSlot(index)}
                                lead={
                                    <input
                                        type="radio"
                                        name="activeCharacter"
                                        checked={activeSlot === index}
                                        onChange={() => setActiveSlot(index)}
                                        tabIndex={-1}
                                        aria-hidden="true"
                                    />
                                }
                                title={
                                    !slot
                                        ? `--- ${t('emptySlot')} ---`
                                        : (slot.name ?? t('partyUnnamed'))
                                }
                                subtitle={
                                    slot &&
                                    [
                                        slot.origin ? t(slot.origin) : '',
                                        `${t('partyLevelShort')} ${slot.level}`,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')
                                }
                                trailing={
                                    <>
                                        {slot && (
                                            <>
                                                <IconButton
                                                    icon="fas fa-download"
                                                    label={t('export')}
                                                    onClick={() => handleExportSlot(index)}
                                                />
                                                <IconButton
                                                    variant="danger"
                                                    icon="fas fa-trash"
                                                    label={t('delete')}
                                                    onClick={() => handleDeleteSlot(index)}
                                                />
                                            </>
                                        )}
                                        <label
                                            htmlFor={`import-slot-${index}`}
                                            className={buttonClassName({
                                                square: true,
                                                className: 'buttonlike',
                                            })}
                                            title={t('import')}
                                            aria-label={t('import')}
                                        >
                                            <i className="fas fa-upload" aria-hidden="true"></i>
                                        </label>
                                        <input
                                            id={`import-slot-${index}`}
                                            type="file"
                                            accept=".json,application/json"
                                            className="hidden"
                                            onChange={e => {
                                                const file = e.target.files?.[0];
                                                if (file) {
                                                    handleImportToSlot(index, file);
                                                }
                                                e.target.value = '';
                                            }}
                                        />
                                    </>
                                }
                            />
                        ))}
                    </div>
                </>
            )}

            {activeSubTab === 'system' && (
                <>
                    <FormGrid columns={2}>
                        <Field layout="stacked" label={t('language')} htmlFor="language-select">
                            <select
                                id="language-select"
                                value={currentLanguage}
                                onChange={handleLanguageChange}
                            >
                                {sortByLocalizedLabel(
                                    Object.entries(LANGUAGES),
                                    t,
                                    ([, label]) => label,
                                ).map(([lang, label]) => (
                                    <option key={lang} value={lang}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field layout="stacked" label={t('theme')} htmlFor="theme-select">
                            <select
                                id="theme-select"
                                value={currentTheme}
                                onChange={handleThemeChange}
                            >
                                {sortByLocalizedLabel(
                                    Object.entries(THEMES),
                                    t,
                                    ([, label]) => label,
                                ).map(([lang, label]) => (
                                    <option key={lang} value={lang}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field layout="stacked" label={t('region')} htmlFor="region-select">
                            <select
                                id="region-select"
                                value={currentRegion}
                                onChange={handleRegionChange}
                            >
                                {sortByLocalizedLabel(
                                    Object.entries(REGIONS),
                                    t,
                                    ([, label]) => label,
                                ).map(([region, label]) => (
                                    <option key={region} value={region}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field
                            layout="stacked"
                            label={t('weightUnit')}
                            htmlFor="weight-unit-select"
                        >
                            <select
                                id="weight-unit-select"
                                value={currentWeightUnit}
                                onChange={handleWeightUnitChange}
                            >
                                {Object.entries(WEIGHT_UNITS).map(([unit, label]) => (
                                    <option key={unit} value={unit}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </FormGrid>

                    <fieldset>
                        <legend>{t('crtDisplayEffects')}</legend>
                        <div className="row l-spaceAround">
                            {DISPLAY_EFFECTS.map(val => (
                                <div className="row u-width-auto" key={val}>
                                    <input
                                        type="radio"
                                        id={`crtDisplayEffects_${val}`}
                                        name="crtDisplayEffects"
                                        value={val}
                                        checked={displayEffects === val}
                                        onChange={() => setDisplayEffects(val)}
                                    />
                                    <label htmlFor={`crtDisplayEffects_${val}`}>{t(val)}</label>
                                </div>
                            ))}
                        </div>
                    </fieldset>

                    <fieldset>
                        <legend>{t('soundEffects')}</legend>
                        <div className="row l-spaceAround">
                            {[true, false].map(enabled => {
                                const val = enabled ? 'on' : 'off';
                                return (
                                    <div className="row u-width-auto" key={val}>
                                        <input
                                            type="radio"
                                            id={`soundEffects_${val}`}
                                            name="soundEffects"
                                            value={val}
                                            checked={soundEnabled === enabled}
                                            onChange={() => handleSoundChange(enabled)}
                                        />
                                        <label htmlFor={`soundEffects_${val}`}>{t(val)}</label>
                                    </div>
                                );
                            })}
                        </div>
                    </fieldset>

                    <hr />

                    {/* Bug report: opens a new GitHub issue in another tab */}
                    <a
                        className={`${buttonClassName({ variant: 'secondary' })} buttonlike`}
                        href={BUG_REPORT_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        {t('reportBug')}
                    </a>

                    {/* Reset Memory */}
                    <Button variant="danger" onClick={handleResetMemory}>
                        {t('resetMemory')}
                    </Button>
                </>
            )}

            {activeSubTab === 'party' && <PartyPanel />}
        </section>
    );
}

export default SettingsTab;

function downloadJson(fileName: string, json: string) {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
