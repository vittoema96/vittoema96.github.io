import { UISettingsManager } from '@/services/UISettingsManager.ts';

/**
 * UI sound effects (Fallout 3 / New Vegas Pip-Boy sounds, files in `public/sounds/`).
 *
 * Each semantic name maps to one or more files; with several, one is picked at random
 * so repeated sounds (dice, typing) do not feel mechanical.
 */
const SOUND_FILES = {
    tab: ['tab'],
    subtab: ['subtab'],
    itemSelect: ['item-select'],
    itemDeselect: ['item-deselect'],
    sortUp: ['sort-up'],
    sortDown: ['sort-down'],
    boot: ['boot'],
    popupOpen: ['popup-open'],
    popupClose: ['popup-close'],
    confirm: ['confirm'],
    toast: ['toast'],
    error: ['error'],
    key: ['key-1', 'key-2', 'key-3', 'key-4', 'key-5', 'key-6'],
} as const satisfies Record<string, readonly string[]>;

export type SoundName = keyof typeof SOUND_FILES;

/** The same sound is not restarted within this window (held buttons, double events). */
const MIN_INTERVAL_MS = 60;
/** Gap between the key presses of a dice roll. */
const KEY_GAP_SECONDS = 0.07;
/** A roll of many dice still sounds like a short burst. */
const MAX_KEYS = 6;

/**
 * Boot screen soundtrack, in seconds from mount. Follows the animation timings in
 * `styles/tokens.css`: the logo turns on at 0.1s (1s long), then each of the 4 boot
 * lines types for 1s, one after the other. `boot.wav` (Fallout 4 Pip-Boy power-on, ~4s)
 * keeps playing under the key presses; it must end before the boot screen (6s).
 */
const BOOT_TURN_ON_AT = 0.1;
const BOOT_FIRST_LINE_AT = 1.1;
const BOOT_LINE_SECONDS = 1;
const BOOT_LINES = 4;
const BOOT_KEYS_PER_LINE = 6;
const BOOT_SEQUENCE: { at: number; sound: SoundName }[] = [
    { at: BOOT_TURN_ON_AT, sound: 'boot' },
    ...Array.from({ length: BOOT_LINES * BOOT_KEYS_PER_LINE }, (_, i) => ({
        at:
            BOOT_FIRST_LINE_AT +
            Math.floor(i / BOOT_KEYS_PER_LINE) * BOOT_LINE_SECONDS +
            (i % BOOT_KEYS_PER_LINE) * (BOOT_LINE_SECONDS / BOOT_KEYS_PER_LINE) * 0.9,
        sound: 'key' as const,
    })),
];
const BOOT_END_AT = BOOT_FIRST_LINE_AT + BOOT_LINES * BOOT_LINE_SECONDS;
let bootPlayed = false;

let context: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const lastPlayed = new Map<SoundName, number>();

const getContext = (): AudioContext | null => {
    if (!context && typeof window !== 'undefined' && 'AudioContext' in window) {
        context = new AudioContext();
    }
    return context;
};

const loadBuffer = (ctx: AudioContext, file: string): Promise<AudioBuffer | null> => {
    let buffer = buffers.get(file);
    if (!buffer) {
        buffer = fetch(`/sounds/${file}.wav`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`Sound ${file}: HTTP ${response.status}`);
                }
                return response.arrayBuffer();
            })
            .then(data => ctx.decodeAudioData(data))
            .catch(() => {
                // Retry on a later play (e.g. offline before the service worker cached it).
                buffers.delete(file);
                return null;
            });
        buffers.set(file, buffer);
    }
    return buffer;
};

const preloadAll = (ctx: AudioContext): void => {
    Object.values(SOUND_FILES)
        .flat()
        .forEach(file => void loadBuffer(ctx, file));
};

const schedule = (name: SoundName, delaySeconds: number): void => {
    const ctx = getContext();
    if (!ctx) {
        return;
    }
    if (ctx.state !== 'running') {
        ctx.resume().catch(() => {});
    }
    const variants: readonly string[] = SOUND_FILES[name];
    const file = variants[Math.floor(Math.random() * variants.length)];
    if (!file) {
        return;
    }
    const startAt = ctx.currentTime + delaySeconds;
    void loadBuffer(ctx, file).then(buffer => {
        if (!buffer) {
            return;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(Math.max(startAt, ctx.currentTime));
    });
};

/**
 * Browsers (iOS Safari above all) start audio only inside a user gesture, and iOS
 * suspends it again after the app goes to the background: every tap resumes it.
 */
const unlock = (): void => {
    if (!UISettingsManager.getSoundEnabled()) {
        return;
    }
    const ctx = getContext();
    if (ctx && ctx.state !== 'running') {
        ctx.resume().catch(() => {});
        preloadAll(ctx);
    }
};

export class SoundManager {
    /** Call once at startup. */
    static init(): void {
        document.addEventListener('pointerdown', unlock, { capture: true });
        document.addEventListener('keydown', unlock, { capture: true });
    }

    /** Plays a UI sound if sound effects are enabled. */
    static play(name: SoundName): void {
        if (!UISettingsManager.getSoundEnabled()) {
            return;
        }
        const now = performance.now();
        const last = lastPlayed.get(name);
        if (last !== undefined && now - last < MIN_INTERVAL_MS) {
            return;
        }
        lastPlayed.set(name, now);
        schedule(name, 0);
    }

    /**
     * Boot screen sounds, once per app start. Browsers allow sound before the first
     * tap only in some cases (installed PWA on Chrome/Android, sites often visited on
     * desktop Chrome); elsewhere the sequence joins in from the first tap, skipping
     * what already went by, and is dropped if no tap comes before the boot ends.
     */
    static playBootSequence(): void {
        if (bootPlayed || !UISettingsManager.getSoundEnabled()) {
            return;
        }
        const ctx = getContext();
        if (!ctx) {
            return;
        }
        bootPlayed = true;
        const bootStart = performance.now();
        preloadAll(ctx);

        const start = () => {
            const elapsed = (performance.now() - bootStart) / 1000;
            BOOT_SEQUENCE.forEach(({ at, sound }) => {
                if (at >= elapsed) {
                    schedule(sound, at - elapsed);
                }
            });
        };

        if (ctx.state === 'running') {
            start();
            return;
        }
        const onStateChange = () => {
            if (ctx.state === 'running') {
                ctx.removeEventListener('statechange', onStateChange);
                start();
            }
        };
        ctx.addEventListener('statechange', onStateChange);
        setTimeout(() => ctx.removeEventListener('statechange', onStateChange), BOOT_END_AT * 1000);
        ctx.resume().catch(() => {});
    }

    /** Terminal key presses, one per rolled die. */
    static playDiceRoll(diceCount: number): void {
        if (!UISettingsManager.getSoundEnabled()) {
            return;
        }
        const keys = Math.min(Math.max(diceCount, 1), MAX_KEYS);
        for (let i = 0; i < keys; i++) {
            schedule('key', i * KEY_GAP_SECONDS);
        }
    }
}
