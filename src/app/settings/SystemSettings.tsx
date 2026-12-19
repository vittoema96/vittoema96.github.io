import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    UISettingsManager,
    Theme,
    THEMES,
    DISPLAY_EFFECT_KEYS,
    EFFECT_LEVELS,
    type DisplayEffects,
    type EffectLevel,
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
import './SystemSettings.css';

/** Label keys of the display effects and of their levels (Settings → System). */
const DISPLAY_EFFECT_LABEL: Record<keyof DisplayEffects, string> = {
    scanLines: 'displayScanLines',
    flicker: 'displayFlicker',
    glow: 'displayGlow',
};
const EFFECT_LEVEL_LABEL: Record<EffectLevel, string> = {
    off: 'off',
    medium: 'displayMedium',
    high: 'displayHigh',
};

const REPO_URL = 'https://github.com/vittoema96/vittoema96.github.io';
/** A new GitHub bug report. No character data is sent: the link carries only the template. */
const BUG_REPORT_URL = `${REPO_URL}/issues/new?template=bug_report.yml`;
const GUIDE_URL = `${REPO_URL}/blob/main/GUIDE.md`;
const FAQ_URL = `${REPO_URL}/blob/main/FAQ.md`;

/** A secondary button that opens a GitHub page in another tab. */
function ExternalLinkButton({ href, label }: Readonly<{ href: string; label: string }>) {
    return (
        <a
            className={`${buttonClassName({ variant: 'secondary' })} buttonlike`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
        >
            {label}
        </a>
    );
}

/**
 * Settings → System: language, theme, region, units, display and sound, bug report, guide and
 * FAQ, reset.
 */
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
    const [displayEffects, setDisplayEffects] = useState(UISettingsManager.getDisplayEffects);

    const handleDisplayEffectChange = (key: keyof DisplayEffects, value: EffectLevel) => {
        setDisplayEffects(UISettingsManager.setDisplayEffects({ [key]: value }));
    };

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
                {/* Grid: the levels head the columns, each effect is a row of radios */}
                <div className="display-effects">
                    <span />
                    {EFFECT_LEVELS.map(level => (
                        <span key={level} className="display-effects__level" aria-hidden="true">
                            {t(EFFECT_LEVEL_LABEL[level])}
                        </span>
                    ))}
                    {DISPLAY_EFFECT_KEYS.map(key => (
                        <div
                            key={key}
                            className="display-effects__row"
                            role="radiogroup"
                            aria-labelledby={`display-${key}-label`}
                        >
                            <span id={`display-${key}-label`} className="display-effects__name">
                                {t(DISPLAY_EFFECT_LABEL[key])}
                            </span>
                            {EFFECT_LEVELS.map(level => (
                                <input
                                    key={level}
                                    type="radio"
                                    id={`display-${key}-${level}`}
                                    name={`display-${key}`}
                                    value={level}
                                    aria-label={t(EFFECT_LEVEL_LABEL[level])}
                                    checked={displayEffects[key] === level}
                                    onChange={() => handleDisplayEffectChange(key, level)}
                                />
                            ))}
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

            {/* Bug report, then the guide and the FAQ, each in another tab */}
            <ExternalLinkButton href={BUG_REPORT_URL} label={t('reportBug')} />
            <div className="row l-distributed">
                <ExternalLinkButton href={GUIDE_URL} label={t('appGuide')} />
                <ExternalLinkButton href={FAQ_URL} label={t('faq')} />
            </div>

            {/* Reset Memory */}
            <Button variant="danger" onClick={handleResetMemory}>
                {t('resetMemory')}
            </Button>
        </>
    );
}

export default SystemSettings;
