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
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { changeLanguage } from '@/locales/i18n.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import { useMapRegion } from '@/app/map/useMapRegion.ts';
import Button, { buttonClassName } from '@/shared/ui/Button.tsx';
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

/** Opens a new GitHub issue. No character data is sent: the link carries no parameters. */
const BUG_REPORT_URL = 'https://github.com/vittoema96/vittoema96.github.io/issues/new';

/** Settings → System: language, theme, region, units, display and sound, bug report, reset. */
function SystemSettings() {
    const { t } = useTranslation();
    const { showConfirm } = usePopup();
    const { resetAll } = useCharacter();
    const [currentTheme, setCurrentTheme] = useState(UISettingsManager.getCurrentTheme);
    const [currentLanguage, setCurrentLanguage] = useState(UISettingsManager.getCurrentLanguage);
    const [currentWeightUnit, setCurrentWeightUnit] = useState(
        UISettingsManager.getCurrentWeightUnit,
    );
    const [soundEnabled, setSoundEnabled] = useState(UISettingsManager.getSoundEnabled);
    const currentRegion = useMapRegion();
    const [displayEffects, setDisplayEffects] = useDisplayEffectsState();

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
                    <select id="theme-select" value={currentTheme} onChange={handleThemeChange}>
                        {sortByLocalizedLabel(Object.entries(THEMES), t, ([, label]) => label).map(
                            ([lang, label]) => (
                                <option key={lang} value={lang}>
                                    {label}
                                </option>
                            ),
                        )}
                    </select>
                </Field>
                <Field layout="stacked" label={t('region')} htmlFor="region-select">
                    <select id="region-select" value={currentRegion} onChange={handleRegionChange}>
                        {sortByLocalizedLabel(Object.entries(REGIONS), t, ([, label]) => label).map(
                            ([region, label]) => (
                                <option key={region} value={region}>
                                    {label}
                                </option>
                            ),
                        )}
                    </select>
                </Field>
                <Field layout="stacked" label={t('weightUnit')} htmlFor="weight-unit-select">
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
    );
}

export default SystemSettings;
