// Games of chance with the tabletop rules ("Playing Games of Chance": Royal Flush p.50-51, abridged
// in New Vegas DLC p.18-19).
// 1. Stakes: the caps bet. 2. Risk: the difficulty. 3. Chance: a LUC + skill test.
// Passed: the stake comes back, and each AP spent on Double Down wins the stake again, halved
// every time. Failed: the stake is lost. Blackjack and Caravan win The Pot instead (the stakes of
// the table: one more stake against a single opponent), which AP cannot raise. Caravan is an
// opposed test (Royal Flush only): the side with more successes wins, a tie is rolled again.
// Craps and roulette are a bet on a d20 instead, with no caps staked: a right guess gains 1-3 AP.
// Homebrew rules (found online, see HOMEBREW_STAKES): stake levels are presets for the successes
// needed, the complication range and the caps involved; a win doubles the bet (the GM may set
// another multiplier, e.g. a slot machine jackpot).

import type { SkillType } from '@/features/character/model/skills.ts';

/** A game decided by a LUC + skill test. */
export type TestGame = {
    id:
        | 'gambleChance'
        | 'gambleBlackjack'
        | 'gamblePoker'
        | 'gambleCaravan'
        | 'gambleHbDice'
        | 'gambleHbNumbers'
        | 'gambleHbBluff'
        | 'gambleHbMachines'
        | 'gambleHbSports';
    kind: 'test';
    /** The skills the game allows; the first is the default. */
    skills: readonly SkillType[];
    /** Starting difficulty; the GM may change it. */
    difficulty: number;
    /** A win takes The Pot (one more stake); no Double Downs. */
    pot?: boolean;
    /** Opposed to one opponent, whose successes the GM rolls and enters. */
    opposed?: boolean;
};

/** A bet on a d20 roll (craps, roulette). */
export type DiceGame = { id: 'gambleDice'; kind: 'dice' };

export type GamblingGame = TestGame | DiceGame;
export type GamblingGameId = GamblingGame['id'];

export const GAMBLING_GAMES: readonly GamblingGame[] = [
    // Non-specific games start at difficulty 1; the skill is the GM's call
    { id: 'gambleChance', kind: 'test', skills: ['barter', 'science', 'speech'], difficulty: 1 },
    { id: 'gambleBlackjack', kind: 'test', skills: ['science'], difficulty: 2, pot: true },
    { id: 'gamblePoker', kind: 'test', skills: ['science', 'speech'], difficulty: 1 },
    {
        id: 'gambleCaravan',
        kind: 'test',
        skills: ['science'],
        difficulty: 1,
        pot: true,
        opposed: true,
    },
    { id: 'gambleDice', kind: 'dice' },
];

/**
 * Caps won by `count` Double Downs on `stake`: the stake again, then half of it, a quarter…
 * Rounded down. The stake itself (returned on a pass) is not included.
 */
export function doubleDownWinnings(stake: number, count: number): number {
    let total = 0;
    for (let i = 0; i < count; i++) {
        total += stake / 2 ** i;
    }
    return Math.floor(total);
}

/** Craps and roulette bets: on parity, on a quarter of the range, or on the exact number. */
export type D20BetType = 'parity' | 'quarter' | 'exact';

/** AP gained by a right guess. */
export const D20_BET_AP: Record<D20BetType, number> = { parity: 1, quarter: 2, exact: 3 };

/** The quarters as the rules list them: 1-4, 5-9, 10-14, 15-20. */
export const D20_QUARTERS: readonly (readonly [number, number])[] = [
    [1, 4],
    [5, 9],
    [10, 14],
    [15, 20],
];

/**
 * Whether `roll` wins the bet. `guess` is 0 (even) or 1 (odd) for parity, the quarter index
 * (0-3) for quarter, the number (1-20) for exact.
 */
export function isD20BetWon(type: D20BetType, guess: number, roll: number): boolean {
    switch (type) {
        case 'parity':
            return roll % 2 === guess;
        case 'quarter': {
            const range = D20_QUARTERS[guess];
            return !!range && roll >= range[0] && roll <= range[1];
        }
        case 'exact':
            return roll === guess;
    }
}

export type GamblingResult = 'won' | 'lost' | 'tie';

/** An opposed test: more successes win; the same number is a tie, to be rolled again. */
export function opposedResult(mine: number, theirs: number): GamblingResult {
    return mine === theirs ? 'tie' : mine > theirs ? 'won' : 'lost';
}

/**
 * Caps change when the game is settled: the stake lost, or on a win the stake again (×2) plus the
 * Double Down winnings (×3, ×3.5, ×3.75); The Pot is one more stake, which AP cannot raise;
 * nothing on a tie.
 */
export function gamblingResult(
    stake: number,
    result: GamblingResult,
    doubleDowns: number,
    pot = false,
): number {
    if (result === 'tie') {
        return 0;
    }
    if (result === 'lost') {
        return -stake;
    }
    return pot ? stake : stake + doubleDownWinnings(stake, doubleDowns);
}

/**
 * Homebrew stake levels, presets the GM may change: successes needed, first die that is a
 * complication, and the caps they fit (`minCaps` to `maxCaps`, none above the last level).
 */
export type HomebrewStake = {
    id:
        | 'gambleStakeLow'
        | 'gambleStakeRaised'
        | 'gambleStakeRisky'
        | 'gambleStakeHigh'
        | 'gambleStakeExtreme';
    difficulty: number;
    complicationFrom: number;
    minCaps: number;
    maxCaps?: number;
};

export const HOMEBREW_STAKES: readonly HomebrewStake[] = [
    {
        id: 'gambleStakeLow',
        difficulty: 1,
        complicationFrom: 20,
        minCaps: 0,
        maxCaps: 20,
    },
    {
        id: 'gambleStakeRaised',
        difficulty: 2,
        complicationFrom: 18,
        minCaps: 21,
        maxCaps: 40,
    },
    {
        id: 'gambleStakeRisky',
        difficulty: 3,
        complicationFrom: 16,
        minCaps: 41,
        maxCaps: 60,
    },
    {
        id: 'gambleStakeHigh',
        difficulty: 4,
        complicationFrom: 14,
        minCaps: 61,
        maxCaps: 80,
    },
    {
        id: 'gambleStakeExtreme',
        difficulty: 5,
        complicationFrom: 12,
        minCaps: 81,
    },
];

/**
 * The preset the values match, or undefined for a custom stake. A bet not entered yet (undefined)
 * matches any preset; a bet outside its caps does not.
 */
export function matchingStake(
    difficulty: number,
    complicationFrom: number,
    bet?: number,
): HomebrewStake | undefined {
    return HOMEBREW_STAKES.find(
        stake =>
            stake.difficulty === difficulty &&
            stake.complicationFrom === complicationFrom &&
            (bet === undefined ||
                (bet >= stake.minCaps && (stake.maxCaps === undefined || bet <= stake.maxCaps))),
    );
}

/** Homebrew games by type, each with the skills that fit it. */
export const HOMEBREW_GAMES: readonly TestGame[] = [
    // Thrown dice: craps, roulette
    { id: 'gambleHbDice', kind: 'test', skills: ['throwing'], difficulty: 1 },
    // Numerical judgment: blackjack, keno
    { id: 'gambleHbNumbers', kind: 'test', skills: ['barter'], difficulty: 1 },
    // Obfuscation, against other players: poker, Texas hold'em
    { id: 'gambleHbBluff', kind: 'test', skills: ['speech'], difficulty: 1, opposed: true },
    // Automated: slot machines, robot dealers
    { id: 'gambleHbMachines', kind: 'test', skills: ['science'], difficulty: 1 },
    // Physical: sports betting, animal fights (the skill of the competition)
    {
        id: 'gambleHbSports',
        kind: 'test',
        skills: ['athletics', 'meleeWeapons', 'unarmed'],
        difficulty: 1,
    },
];

/**
 * Homebrew caps change: the bet lost, or won back `multiplier` times (double by default: +bet).
 * Rounded down.
 */
export function homebrewResult(stake: number, result: GamblingResult, multiplier = 2): number {
    if (result === 'tie') {
        return 0;
    }
    if (result === 'lost') {
        return -stake;
    }
    return Math.floor(stake * multiplier) - stake;
}
