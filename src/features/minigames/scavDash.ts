// Scav Dash, a holotape game: the scavenger runs up a three-lane road. Hazards (radroaches,
// mines) and caps come down the lanes; the player changes lane to dodge hazards and grab caps.
// Every step scores 1 and gets a little faster; caps score 10. A hazard ends the run.
// One entity at most per row, so a free lane always exists.

import type { Rng } from '@/features/minigames/cards.ts';

export const LANES = 3;
export const ROWS = 8;
/** The row the scavenger runs on (the bottom one). */
export const PLAYER_ROW = ROWS - 1;

export type DashEntityKind = 'caps' | 'roach' | 'mine';
export type DashEntity = { lane: number; row: number; kind: DashEntityKind };

export type DashState = {
    lane: number;
    entities: DashEntity[];
    steps: number;
    score: number;
    alive: boolean;
};

const CAPS_SCORE = 10;
const HAZARD_CHANCE = 0.45;
const CAPS_CHANCE = 0.2;

export const newDash = (): DashState => ({
    lane: 1,
    entities: [],
    steps: 0,
    score: 0,
    alive: true,
});

/** Milliseconds between steps: starts slow, speeds up, never under 90 ms. */
export const stepDelay = (steps: number) => Math.max(90, 260 - steps * 1.5);

/** What the scavenger meets on the player row: caps are taken, a hazard ends the run. */
function collide(state: DashState): DashState {
    const hit = state.entities.find(e => e.row === PLAYER_ROW && e.lane === state.lane);
    if (!hit) {
        return state;
    }
    if (hit.kind === 'caps') {
        return {
            ...state,
            score: state.score + CAPS_SCORE,
            entities: state.entities.filter(e => e !== hit),
        };
    }
    return { ...state, alive: false };
}

/** Moves left (-1) or right (+1), staying on the road. */
export function moveDash(state: DashState, direction: -1 | 1): DashState {
    if (!state.alive) {
        return state;
    }
    const lane = Math.min(LANES - 1, Math.max(0, state.lane + direction));
    return lane === state.lane ? state : collide({ ...state, lane });
}

/** One step: everything comes down a row, the new top row may get an entity. */
export function stepDash(state: DashState, rng: Rng = Math.random): DashState {
    if (!state.alive) {
        return state;
    }
    const entities = state.entities.map(e => ({ ...e, row: e.row + 1 })).filter(e => e.row < ROWS);
    const roll = rng();
    if (roll < HAZARD_CHANCE + CAPS_CHANCE) {
        const kind: DashEntityKind =
            roll < CAPS_CHANCE ? 'caps' : roll < CAPS_CHANCE + HAZARD_CHANCE / 2 ? 'roach' : 'mine';
        entities.push({ lane: Math.floor(rng() * LANES), row: 0, kind });
    }
    return collide({ ...state, entities, steps: state.steps + 1, score: state.score + 1 });
}
