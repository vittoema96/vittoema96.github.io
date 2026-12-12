// Sky Sentry, a holotape game (original, in the missile defense genre). Warheads fall from the
// top of the sky toward four towns, leaving a trail; from the second wave some split in two.
// Touching the sky fires an interceptor from the nearest battery that still has ammo: it flies
// to that point and bursts in a cloud that grows, holds and fades. Any warhead inside a cloud
// bursts too, so one shot can start a chain. A warhead that lands destroys the town or battery
// it hits. A cleared wave scores the towns standing and the ammo left, then the batteries are
// rebuilt and reloaded. The run ends when no town is left.
// Pure simulation in world units (WORLD_W × WORLD_H, y down); the popup only draws it.

import type { Rng } from '@/features/minigames/cards.ts';

export const WORLD_W = 300;
export const WORLD_H = 400;
/** The ground line; towns and batteries stand on it. */
export const GROUND_Y = 380;
/** No interceptor bursts lower than this. */
export const MIN_TARGET_Y = GROUND_Y - 24;

export const BATTERY_X: readonly number[] = [20, 150, 280];
export const TOWN_X: readonly number[] = [62, 104, 196, 238];
export const AMMO_PER_BATTERY = 10;

const INTERCEPTOR_SPEED = 320;
const CLOUD_RADIUS = 26;
const CLOUD_GROW = 0.35;
const CLOUD_HOLD = 0.45;
const CLOUD_FADE = 0.4;
const CLOUD_LIFE = CLOUD_GROW + CLOUD_HOLD + CLOUD_FADE;
/** How close to a town or battery a warhead must land to destroy it. */
const HIT_RANGE = 14;
const WARHEAD_SCORE = 25;
const TOWN_BONUS = 100;
const AMMO_BONUS = 5;
/** Pause between waves, in seconds. */
const INTERLUDE = 2;

export type Point = { x: number; y: number };
export type Warhead = {
    id: number;
    /** Where it came from (the trail starts there). */
    from: Point;
    pos: Point;
    target: Point;
    speed: number;
    /** It splits when it passes this height, if set. */
    splitY?: number;
};
export type Interceptor = { id: number; from: Point; pos: Point; target: Point };
export type Cloud = { id: number; pos: Point; age: number };

export type SentryState = {
    warheads: Warhead[];
    interceptors: Interceptor[];
    clouds: Cloud[];
    /** Standing, per TOWN_X. */
    towns: boolean[];
    /** Ammo per BATTERY_X; a destroyed battery has none until the next wave. */
    ammo: number[];
    wave: number;
    /** Warheads of this wave still to launch, and the seconds until the next one. */
    toLaunch: number;
    launchIn: number;
    /** Seconds of pause left before the wave starts. */
    interlude: number;
    score: number;
    alive: boolean;
    nextId: number;
};

/** Warheads launched in a wave: 8, 10, 12… */
export const waveWarheads = (wave: number) => 6 + wave * 2;
/** Falling speed in world units per second. */
export const warheadSpeed = (wave: number) => 22 + wave * 6;
/** Seconds between launches, shorter every wave. */
const launchGap = (wave: number) => Math.max(0.35, 1.6 - wave * 0.15);
/** Chance that a warhead splits, from the second wave. */
const splitChance = (wave: number) => (wave < 2 ? 0 : Math.min(0.4, 0.1 * wave));

export const newSentry = (): SentryState => ({
    warheads: [],
    interceptors: [],
    clouds: [],
    towns: TOWN_X.map(() => true),
    ammo: BATTERY_X.map(() => AMMO_PER_BATTERY),
    wave: 1,
    toLaunch: waveWarheads(1),
    launchIn: 0,
    interlude: INTERLUDE,
    score: 0,
    alive: true,
    nextId: 0,
});

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** `pos` moved toward `target` by `step`, stopping on it. */
function advance(pos: Point, target: Point, step: number): Point {
    const left = distance(pos, target);
    if (left <= step) {
        return { ...target };
    }
    return {
        x: pos.x + ((target.x - pos.x) / left) * step,
        y: pos.y + ((target.y - pos.y) / left) * step,
    };
}

/** The radius of a cloud at its age: grows, holds, then shrinks away. */
export function cloudRadius(age: number): number {
    if (age < CLOUD_GROW) {
        return (CLOUD_RADIUS * age) / CLOUD_GROW;
    }
    if (age < CLOUD_GROW + CLOUD_HOLD) {
        return CLOUD_RADIUS;
    }
    return Math.max(0, CLOUD_RADIUS * (1 - (age - CLOUD_GROW - CLOUD_HOLD) / CLOUD_FADE));
}

/** The battery that fires at `target`: the nearest with ammo, or none. */
export function firingBattery(state: SentryState, target: Point): number | null {
    let best: number | null = null;
    BATTERY_X.forEach((x, index) => {
        if ((state.ammo[index] ?? 0) <= 0) {
            return;
        }
        if (best === null || Math.abs(x - target.x) < Math.abs(BATTERY_X[best]! - target.x)) {
            best = index;
        }
    });
    return best;
}

/** Fires an interceptor at `target` (kept above the ground), if a battery has ammo. */
export function fireInterceptor(state: SentryState, target: Point): SentryState {
    if (!state.alive) {
        return state;
    }
    const battery = firingBattery(state, target);
    if (battery === null) {
        return state;
    }
    const from = { x: BATTERY_X[battery]!, y: GROUND_Y - 6 };
    const aim = {
        x: Math.min(WORLD_W, Math.max(0, target.x)),
        y: Math.min(MIN_TARGET_Y, Math.max(0, target.y)),
    };
    const ammo = [...state.ammo];
    ammo[battery] = ammo[battery]! - 1;
    return {
        ...state,
        ammo,
        interceptors: [...state.interceptors, { id: state.nextId, from, pos: from, target: aim }],
        nextId: state.nextId + 1,
    };
}

/** A new warhead from the top, aimed at a town or battery still standing (or any). */
function launch(state: SentryState, rng: Rng, id: number): Warhead {
    const targets = [
        ...TOWN_X.filter((_, i) => state.towns[i]),
        ...BATTERY_X.filter((_, i) => (state.ammo[i] ?? 0) > 0 || rng() < 0.3),
    ];
    const x = targets.length > 0 ? targets[Math.floor(rng() * targets.length)]! : rng() * WORLD_W;
    const from = { x: rng() * WORLD_W, y: 0 };
    const warhead: Warhead = {
        id,
        from,
        pos: from,
        target: { x, y: GROUND_Y },
        speed: warheadSpeed(state.wave),
    };
    if (rng() < splitChance(state.wave)) {
        warhead.splitY = 80 + rng() * 120;
    }
    return warhead;
}

/**
 * Advances the game by `dt` seconds: launches, flights, clouds (and the warheads they catch),
 * landings, the end of a wave.
 */
export function stepSentry(state: SentryState, dt: number, rng: Rng = Math.random): SentryState {
    if (!state.alive) {
        return state;
    }
    if (state.interlude > 0) {
        return { ...state, interlude: Math.max(0, state.interlude - dt) };
    }
    let { nextId, score, toLaunch, launchIn } = state;
    const towns = [...state.towns];
    const ammo = [...state.ammo];

    // Launches
    let warheads = [...state.warheads];
    launchIn -= dt;
    if (toLaunch > 0 && launchIn <= 0) {
        warheads.push(launch(state, rng, nextId));
        nextId++;
        toLaunch--;
        launchIn = launchGap(state.wave) * (0.6 + rng() * 0.8);
    }

    // Interceptors fly; the ones that arrive become clouds
    const clouds = state.clouds
        .map(cloud => ({ ...cloud, age: cloud.age + dt }))
        .filter(cloud => cloud.age < CLOUD_LIFE);
    const interceptors: Interceptor[] = [];
    for (const shot of state.interceptors) {
        const pos = advance(shot.pos, shot.target, INTERCEPTOR_SPEED * dt);
        if (pos.x === shot.target.x && pos.y === shot.target.y) {
            clouds.push({ id: nextId, pos, age: 0 });
            nextId++;
        } else {
            interceptors.push({ ...shot, pos });
        }
    }

    // Warheads fall; some split; the ones in a cloud burst (a new cloud: chains)
    const moved: Warhead[] = [];
    for (const warhead of warheads) {
        const pos = advance(warhead.pos, warhead.target, warhead.speed * dt);
        if (warhead.splitY !== undefined && pos.y >= warhead.splitY) {
            const whole: Warhead = { ...warhead, pos };
            delete whole.splitY;
            moved.push(whole);
            const extra = launch(state, rng, nextId);
            nextId++;
            moved.push({ ...extra, from: pos, pos, speed: warhead.speed });
            continue;
        }
        moved.push({ ...warhead, pos });
    }
    warheads = [];
    for (const warhead of moved) {
        const caught = clouds.some(
            cloud => distance(cloud.pos, warhead.pos) <= cloudRadius(cloud.age),
        );
        if (caught) {
            score += WARHEAD_SCORE;
            clouds.push({ id: nextId, pos: warhead.pos, age: 0 });
            nextId++;
            continue;
        }
        if (warhead.pos.y >= GROUND_Y) {
            // Landed: the town or battery it hits is gone
            TOWN_X.forEach((x, i) => {
                if (Math.abs(x - warhead.pos.x) <= HIT_RANGE) {
                    towns[i] = false;
                }
            });
            BATTERY_X.forEach((x, i) => {
                if (Math.abs(x - warhead.pos.x) <= HIT_RANGE) {
                    ammo[i] = 0;
                }
            });
            clouds.push({ id: nextId, pos: warhead.pos, age: CLOUD_GROW });
            nextId++;
            continue;
        }
        warheads.push(warhead);
    }

    const next: SentryState = {
        ...state,
        warheads,
        interceptors,
        clouds,
        towns,
        ammo,
        toLaunch,
        launchIn,
        score,
        nextId,
        alive: towns.some(Boolean),
    };
    const cleared =
        toLaunch === 0 && warheads.length === 0 && interceptors.length === 0 && clouds.length === 0;
    if (!next.alive || !cleared) {
        return next;
    }
    // Wave cleared: bonus, batteries rebuilt and reloaded, a pause, the next wave
    const standing = towns.filter(Boolean).length;
    const spare = ammo.reduce((sum, n) => sum + n, 0);
    const wave = state.wave + 1;
    return {
        ...next,
        score: score + standing * TOWN_BONUS + spare * AMMO_BONUS,
        wave,
        ammo: BATTERY_X.map(() => AMMO_PER_BATTERY),
        toLaunch: waveWarheads(wave),
        launchIn: 0,
        interlude: INTERLUDE,
    };
}
