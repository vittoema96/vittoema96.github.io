// ─── Theme ───────────────────────────────────────────────────────────────────

export const THEMES = {
    'theme-fallout-3': 'Fallout 3',
    'theme-fallout-new-vegas': 'Fallout New Vegas',
    'theme-old-world-blues': 'Old World Blues',
    'theme-dead-money': 'Dead Money',
    'theme-the-institute': 'The Institute',
    'theme-the-kings': 'The Kings',
} as const;

export type Theme = keyof typeof THEMES;
export const DEFAULT_THEME: Theme = 'theme-fallout-3';

// ─── Language ─────────────────────────────────────────────────────────────────

export const LANGUAGES = {
    it: 'Italiano',
    en: 'English',
} as const;

export type Language = keyof typeof LANGUAGES;
export const DEFAULT_LANGUAGE: Language = 'en';

// ─── Map Region ──────────────────────────────────────────────────────────────

export const REGIONS = {
    mojave: 'Mojave',
    commonwealth: 'Commonwealth',
    capitalWasteland: 'Capital Wasteland',
} as const;

export type MapRegion = keyof typeof REGIONS;
export const DEFAULT_REGION: MapRegion = 'mojave';

// ─── Weight Unit ─────────────────────────────────────────────────────────────

export const WEIGHT_UNITS = {
    kg: 'kg',
    lb: 'lb',
} as const;

export type WeightUnit = keyof typeof WEIGHT_UNITS;
export const DEFAULT_WEIGHT_UNIT: WeightUnit = 'kg';

// ─── Display Effects ──────────────────────────────────────────────────────────

/** Every display effect has the same three levels. */
export const EFFECT_LEVELS = ['off', 'medium', 'high'] as const;
export type EffectLevel = (typeof EFFECT_LEVELS)[number];

/**
 * scanLines: CRT scan lines over the whole screen. flicker: brightness pulses, independent of
 * the scan lines. glow: halo around text, icons and some containers.
 */
export interface DisplayEffects {
    scanLines: EffectLevel;
    flicker: EffectLevel;
    glow: EffectLevel;
}
export const DISPLAY_EFFECT_KEYS = ['scanLines', 'flicker', 'glow'] as const;

/**
 * Medium is the closest match to the app's old default look (the retired CRT_effect 'on'): the
 * glow is the same, lines and flicker are a little stronger. High is stronger still.
 */
export const DEFAULT_DISPLAY_EFFECTS: DisplayEffects = {
    scanLines: 'medium',
    flicker: 'medium',
    glow: 'medium',
};

/**
 * The retired single setting (CRT_effect) as the closest levels that replace it. The old lines
 * flickered (about 13% dark on average, 'on') or were static and faint (5%, 'noFlicker'); the
 * nearest new levels are medium (18% lines, a 13% pulse), a little stronger.
 */
const LEGACY_DISPLAY_EFFECTS: Record<string, Pick<DisplayEffects, 'scanLines' | 'flicker'>> = {
    on: { scanLines: 'medium', flicker: 'medium' },
    noFlicker: { scanLines: 'medium', flicker: 'off' },
    off: { scanLines: 'off', flicker: 'off' },
};

// ─── Sound Effects ────────────────────────────────────────────────────────────

/** On by default; players can turn it off in Settings → System. */
export const DEFAULT_SOUND_ENABLED = true;

// ─── Storage ──────────────────────────────────────────────────────────────────

type UISettings = {
    /** Retired 2026-12-12: replaced by SCAN_LINES and FLICKER (migrateLegacyKeys). */
    CRT_effect?: string;
    SCAN_LINES?: EffectLevel;
    FLICKER?: EffectLevel;
    GLOW?: EffectLevel;
    THEME?: Theme;
    LANGUAGE?: Language;
    REGION?: MapRegion;
    WEIGHT_UNIT?: WeightUnit;
    SOUND_ENABLED?: boolean;
};

const SETTINGS_KEY = 'PB3K_settings';
const settingsListeners = new Set<() => void>();

/**
 * TODO: Remove this migration after a few releases (added 2026-06-18).
 *
 * Before the UISettingsManager refactor, 'theme' and 'language' were stored
 * as separate localStorage keys. This one-shot migration moves them into the
 * unified PB3K_settings object so all UI preferences live in one place.
 */
const migrateLegacyKeys = (settings: UISettings): void => {
    let migrated = false;

    if (!settings.LANGUAGE) {
        const legacy = localStorage.getItem('language');
        if (legacy && legacy in LANGUAGES) {
            settings.LANGUAGE = legacy as Language;
            localStorage.removeItem('language');
            migrated = true;
        }
    }
    if (!settings.THEME) {
        const legacy = localStorage.getItem('theme');
        if (legacy && legacy in THEMES) {
            settings.THEME = legacy as Theme;
            localStorage.removeItem('theme');
            migrated = true;
        }
    }

    // 2026-12-12: the single CRT_effect (on / noFlicker / off) became scan lines + flicker.
    if (settings.CRT_effect !== undefined) {
        const legacy = LEGACY_DISPLAY_EFFECTS[settings.CRT_effect];
        if (legacy) {
            settings.SCAN_LINES ??= legacy.scanLines;
            settings.FLICKER ??= legacy.flicker;
        }
        delete settings.CRT_effect;
        migrated = true;
    }

    if (migrated) {
        saveSettings(settings);
    }
};

const loadSettings = (): UISettings => {
    try {
        const settings: UISettings = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
        migrateLegacyKeys(settings);
        return settings;
    } catch {
        return {};
    }
};

const saveSettings = (settings: UISettings): void => {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (error) {
        // Full or unavailable storage: the change still applies to this session.
        console.error('Could not save UI settings', error);
    }
    settingsListeners.forEach(listener => listener());
};

// ─── Manager ──────────────────────────────────────────────────────────────────

export class UISettingsManager {
    /** Subscribes to persisted settings changes in this window and other tabs. */
    static subscribe(listener: () => void): () => void {
        settingsListeners.add(listener);
        const handleStorage = (event: StorageEvent) => {
            if (
                event.storageArea === localStorage &&
                (event.key === SETTINGS_KEY || event.key === null)
            ) {
                listener();
            }
        };
        window.addEventListener('storage', handleStorage);
        return () => {
            settingsListeners.delete(listener);
            window.removeEventListener('storage', handleStorage);
        };
    }

    // ── Language ────────────────────────────────────────────────────────────────

    static isLanguage(value: string | null): value is Language {
        return !!value && value in LANGUAGES;
    }

    static getCurrentLanguage(): Language {
        const saved = loadSettings().LANGUAGE;
        if (saved) {
            return saved;
        }

        const browserLanguages = navigator.languages || [navigator.language];
        for (const lang of browserLanguages) {
            const shortLang = lang.split('-')[0] ?? DEFAULT_LANGUAGE;
            if (UISettingsManager.isLanguage(shortLang)) {
                return shortLang;
            }
        }

        return DEFAULT_LANGUAGE;
    }

    /** Persists the selected language (does NOT trigger i18next). */
    static saveLanguage(language: Language): void {
        saveSettings({ ...loadSettings(), LANGUAGE: language });
    }

    // ── Theme ──────────────────────────────────────────────────────────────────

    static isTheme(value: string | null): value is Theme {
        return !!value && value in THEMES;
    }

    static getCurrentTheme(): Theme {
        return loadSettings().THEME ?? DEFAULT_THEME;
    }

    /**
     * Applies a theme to the document body and syncs the PWA theme-color meta tag.
     * Uses classList to avoid clobbering other body classes.
     */
    static applyTheme(theme: Theme | null = null): Theme {
        const nextTheme = theme ?? UISettingsManager.getCurrentTheme();

        const themeKeys = Object.keys(THEMES) as Theme[];
        themeKeys.forEach(t => document.body.classList.remove(t));
        document.body.classList.add(nextTheme);

        const primaryColor = getComputedStyle(document.body).getPropertyValue('--primary-color');
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', primaryColor);

        return nextTheme;
    }

    /** Persists and applies a theme. */
    static setTheme(theme: Theme): Theme {
        saveSettings({ ...loadSettings(), THEME: theme });
        return UISettingsManager.applyTheme(theme);
    }

    // ── Map Region ─────────────────────────────────────────────────────────────

    static isRegion(value: string | null | undefined): value is MapRegion {
        return !!value && value in REGIONS;
    }

    static getCurrentRegion(): MapRegion {
        const saved = loadSettings().REGION;
        return UISettingsManager.isRegion(saved) ? saved : DEFAULT_REGION;
    }

    static setRegion(region: MapRegion): MapRegion {
        saveSettings({ ...loadSettings(), REGION: region });
        return region;
    }

    // ── Weight Unit ───────────────────────────────────────────────────────────

    static isWeightUnit(value: string | null | undefined): value is WeightUnit {
        return !!value && value in WEIGHT_UNITS;
    }

    static getCurrentWeightUnit(): WeightUnit {
        const saved = loadSettings().WEIGHT_UNIT;
        return UISettingsManager.isWeightUnit(saved) ? saved : DEFAULT_WEIGHT_UNIT;
    }

    static setWeightUnit(unit: WeightUnit): WeightUnit {
        saveSettings({ ...loadSettings(), WEIGHT_UNIT: unit });
        return unit;
    }

    // ── Display Effects ────────────────────────────────────────────────────────

    static getDisplayEffects(): DisplayEffects {
        const saved = loadSettings();
        const level = (value: unknown, fallback: EffectLevel): EffectLevel =>
            EFFECT_LEVELS.includes(value as EffectLevel) ? (value as EffectLevel) : fallback;
        return {
            scanLines: level(saved.SCAN_LINES, DEFAULT_DISPLAY_EFFECTS.scanLines),
            flicker: level(saved.FLICKER, DEFAULT_DISPLAY_EFFECTS.flicker),
            glow: level(saved.GLOW, DEFAULT_DISPLAY_EFFECTS.glow),
        };
    }

    /** Sets body data-scan-lines / data-flicker / data-glow, read by styles.css and base.css. */
    static applyDisplayEffects(
        effects: DisplayEffects = UISettingsManager.getDisplayEffects(),
    ): DisplayEffects {
        document.body.dataset['scanLines'] = effects.scanLines;
        document.body.dataset['flicker'] = effects.flicker;
        document.body.dataset['glow'] = effects.glow;
        return effects;
    }

    /** Persists and applies some of the display effects. */
    static setDisplayEffects(changes: Partial<DisplayEffects>): DisplayEffects {
        const next = { ...UISettingsManager.getDisplayEffects(), ...changes };
        saveSettings({
            ...loadSettings(),
            SCAN_LINES: next.scanLines,
            FLICKER: next.flicker,
            GLOW: next.glow,
        });
        return UISettingsManager.applyDisplayEffects(next);
    }

    // ── Sound Effects ──────────────────────────────────────────────────────────

    static getSoundEnabled(): boolean {
        const saved = loadSettings().SOUND_ENABLED;
        return typeof saved === 'boolean' ? saved : DEFAULT_SOUND_ENABLED;
    }

    static setSoundEnabled(enabled: boolean): boolean {
        saveSettings({ ...loadSettings(), SOUND_ENABLED: enabled });
        return enabled;
    }

    // ── Bootstrap ──────────────────────────────────────────────────────────────

    /** Call once at app startup before React renders to avoid visual flicker. */
    static applyAll(): void {
        UISettingsManager.applyTheme();
        UISettingsManager.applyDisplayEffects();
    }
}
