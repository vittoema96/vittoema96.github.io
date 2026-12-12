// Trade routes: a card game against the computer. Each side builds three fleets (piles of
// cards), each facing one of the other side's fleets on a route. A fleet is ready to sail with
// a cargo value from 21 to 26; a route goes to the ready fleet with the higher value, or to the
// only ready one; a tie keeps it blocked. The game ends when all three routes have a winner at
// once, and the side holding at least two of them wins.
//
// Number cards (Ace–10) are cargo on one's own fleets. The second card sets the direction
// (ascending or descending), later cards must follow it, and two consecutive cards never share
// a value; a card of the fleet's suit ignores the direction and sets a new one. Face cards and
// Jokers go on a number card of any fleet (at most three on one card): Jack removes it, Queen
// (top card only) reverses the direction (on a lone card: sets descending) and sets her suit,
// King doubles it, Joker removes every other card of that suit (on an Ace) or of that value.
//
// Here each side plays a shuffled 54-card deck (Jokers included). Eight cards are dealt; for the
// first three turns each side must start one of its empty fleets with a number card and cannot
// discard or draw; then five cards are left and a card is drawn after every action while the
// deck lasts. A side with an empty hand passes; two passes in a row end the game.

import { RANKS, type Rng, shuffle, type Suit, SUITS } from '@/features/minigames/cards.ts';

export type Rank = (typeof RANKS)[number] | 'JK';
export type Card = { id: string; rank: Rank; suit: Suit | null };

/** A number card on a fleet with the face cards and Jokers played on it. */
export type FleetCard = { card: Card; faces: Card[] };
export type Fleet = FleetCard[];

export type Side = 'player' | 'opponent';

export type SideState = {
    deck: Card[];
    hand: Card[];
    fleets: [Fleet, Fleet, Fleet];
    /** Turns played so far, to know when the opening (the first three) is over. */
    turns: number;
};

export type TradeRoutesOutcome = 'win' | 'lose' | 'draw';

export type TradeRoutesGame = {
    player: SideState;
    opponent: SideState;
    turn: Side;
    bet: number;
    /** Consecutive turns passed for lack of a legal action; two in a row end the game. */
    passes: number;
    /** From the player's side; null while the game goes on. */
    outcome: TradeRoutesOutcome | null;
};

export type TradeRoutesMove =
    /** A number card on one's own fleet, or a face card on the card at `target` of any fleet. */
    | { kind: 'play'; cardId: string; side: Side; fleet: number; target?: number }
    | { kind: 'discard'; cardId: string }
    | { kind: 'disband'; fleet: number };

export const OPENING_TURNS = 3;
export const HAND_SIZE = 8;
export const MIN_CARGO = 21;
export const MAX_CARGO = 26;
/** Face cards a number card can hold; a Jack can still remove a full one. */
export const MAX_FACES = 3;

export const other = (side: Side): Side => (side === 'player' ? 'opponent' : 'player');

export const isNumberCard = (card: Card) =>
    card.rank !== 'J' && card.rank !== 'Q' && card.rank !== 'K' && card.rank !== 'JK';

/** Ace 1, the others their number; face cards and Jokers 0. */
export const cardValue = (card: Card) =>
    !isNumberCard(card) ? 0 : card.rank === 'A' ? 1 : Number(card.rank);

export function newDeck(prefix: string, rng: Rng = Math.random): Card[] {
    const deck: Card[] = SUITS.flatMap(suit =>
        RANKS.map(rank => ({ id: `${prefix}${rank}${suit}`, rank, suit })),
    );
    deck.push({ id: `${prefix}JK1`, rank: 'JK', suit: null });
    deck.push({ id: `${prefix}JK2`, rank: 'JK', suit: null });
    return shuffle(deck, rng);
}

/** A side with eight cards in hand, at least three of them numbers to open the fleets. */
function newSide(prefix: string, rng: Rng): SideState {
    for (;;) {
        const deck = newDeck(prefix, rng);
        const hand = deck.slice(0, HAND_SIZE);
        if (hand.filter(isNumberCard).length >= OPENING_TURNS) {
            return { deck: deck.slice(HAND_SIZE), hand, fleets: [[], [], []], turns: 0 };
        }
    }
}

export function newGame(bet: number, rng: Rng = Math.random): TradeRoutesGame {
    return {
        player: newSide('p', rng),
        opponent: newSide('o', rng),
        turn: 'player',
        bet,
        passes: 0,
        outcome: null,
    };
}

export const isOpening = (state: SideState) => state.turns < OPENING_TURNS;

/** Cargo value: the number cards, each doubled by every King on it. */
export const fleetValue = (fleet: Fleet) =>
    fleet.reduce(
        (sum, { card, faces }) =>
            sum + cardValue(card) * 2 ** faces.filter(face => face.rank === 'K').length,
        0,
    );

export const isReady = (value: number) => value >= MIN_CARGO && value <= MAX_CARGO;

/**
 * The direction set by the last two cards, reversed by each Queen on the top card. Without one
 * (a single card, or two equal ones left next to each other by a Jack) there is none, unless a
 * Queen is on the top card: the first sets descending, each further one reverses it.
 */
export function fleetDirection(fleet: Fleet): 'up' | 'down' | null {
    const top = fleet[fleet.length - 1];
    if (!top) {
        return null;
    }
    const previous = fleet[fleet.length - 2];
    const delta = previous ? cardValue(top.card) - cardValue(previous.card) : 0;
    const queens = top.faces.filter(face => face.rank === 'Q').length;
    if (delta === 0) {
        return queens === 0 ? null : queens % 2 === 1 ? 'down' : 'up';
    }
    return delta > 0 !== (queens % 2 === 1) ? 'up' : 'down';
}

/** The suit of the last Queen on the top card, otherwise the top card's own. */
export function fleetSuit(fleet: Fleet): Suit | null {
    const top = fleet[fleet.length - 1];
    if (!top) {
        return null;
    }
    const queen = [...top.faces].reverse().find(face => face.rank === 'Q');
    return (queen ?? top.card).suit;
}

/** Who holds route `index` right now; null when nobody is ready or the values tie. */
export function routeWinner(game: TradeRoutesGame, index: number): Side | null {
    const mine = fleetValue(game.player.fleets[index]!);
    const theirs = fleetValue(game.opponent.fleets[index]!);
    const playerReady = isReady(mine);
    const opponentReady = isReady(theirs);
    if (playerReady && opponentReady) {
        return mine === theirs ? null : mine > theirs ? 'player' : 'opponent';
    }
    return playerReady ? 'player' : opponentReady ? 'opponent' : null;
}

/** Whether a number card can go on top of the fleet. */
export function canAddCargo(fleet: Fleet, card: Card): boolean {
    const top = fleet[fleet.length - 1];
    if (!top) {
        return true;
    }
    const value = cardValue(card);
    const topValue = cardValue(top.card);
    if (value === topValue) {
        return false;
    }
    if (card.suit === fleetSuit(fleet)) {
        return true;
    }
    const direction = fleetDirection(fleet);
    return direction === null || (direction === 'up' ? value > topValue : value < topValue);
}

/** Every action `side` can take now. */
export function legalMoves(game: TradeRoutesGame, side: Side): TradeRoutesMove[] {
    const me = game[side];
    const opening = isOpening(me);
    const moves: TradeRoutesMove[] = [];
    // An empty hand passes: running out of cards never forces a disband
    if (me.hand.length === 0) {
        return moves;
    }
    for (const card of me.hand) {
        if (isNumberCard(card)) {
            me.fleets.forEach((fleet, index) => {
                if (opening ? fleet.length === 0 : canAddCargo(fleet, card)) {
                    moves.push({ kind: 'play', cardId: card.id, side, fleet: index });
                }
            });
        } else if (!opening) {
            for (const targetSide of ['player', 'opponent'] as const) {
                game[targetSide].fleets.forEach((fleet, index) => {
                    fleet.forEach((entry, target) => {
                        const full = card.rank !== 'J' && entry.faces.length >= MAX_FACES;
                        if (!full && (card.rank !== 'Q' || target === fleet.length - 1)) {
                            moves.push({
                                kind: 'play',
                                cardId: card.id,
                                side: targetSide,
                                fleet: index,
                                target,
                            });
                        }
                    });
                });
            }
        }
        if (!opening) {
            moves.push({ kind: 'discard', cardId: card.id });
        }
    }
    if (!opening) {
        me.fleets.forEach((fleet, index) => {
            if (fleet.length > 0) {
                moves.push({ kind: 'disband', fleet: index });
            }
        });
    }
    return moves;
}

const sameMove = (a: TradeRoutesMove, b: TradeRoutesMove) =>
    a.kind === b.kind &&
    (a.kind === 'disband'
        ? a.fleet === (b as typeof a).fleet
        : a.cardId === (b as typeof a).cardId &&
          (a.kind === 'discard' ||
              (a.side === (b as typeof a).side &&
                  a.fleet === (b as typeof a).fleet &&
                  a.target === (b as typeof a).target)));

export const isLegal = (game: TradeRoutesGame, side: Side, move: TradeRoutesMove) =>
    legalMoves(game, side).some(legal => sameMove(legal, move));

function cloneSide(state: SideState): SideState {
    return {
        deck: [...state.deck],
        hand: [...state.hand],
        fleets: state.fleets.map(fleet =>
            fleet.map(entry => ({ card: entry.card, faces: [...entry.faces] })),
        ) as SideState['fleets'],
        turns: state.turns,
    };
}

/** The Joker's storm: every other number card of the suit (on an Ace) or value leaves the table. */
function storm(game: TradeRoutesGame, target: Card) {
    const hit = (card: Card) =>
        card.id !== target.id &&
        (target.rank === 'A' ? card.suit === target.suit : card.rank === target.rank);
    for (const side of ['player', 'opponent'] as const) {
        game[side].fleets = game[side].fleets.map(fleet =>
            fleet.filter(entry => !hit(entry.card)),
        ) as SideState['fleets'];
    }
}

/** When nobody can act twice in a row, the routes are counted as they stand. */
function outcomeByStanding(game: TradeRoutesGame): TradeRoutesOutcome {
    const winners = [0, 1, 2].map(index => routeWinner(game, index));
    const mine = winners.filter(w => w === 'player').length;
    const theirs = winners.filter(w => w === 'opponent').length;
    return mine === theirs ? 'draw' : mine > theirs ? 'win' : 'lose';
}

/** The game is over when all three routes have a winner at the same time. */
function finalOutcome(game: TradeRoutesGame): TradeRoutesOutcome | null {
    const winners = [0, 1, 2].map(index => routeWinner(game, index));
    if (winners.some(w => w === null)) {
        return null;
    }
    return winners.filter(w => w === 'player').length >= 2 ? 'win' : 'lose';
}

/**
 * `side` takes its action (ignored when not legal), draws after the opening, then the turn
 * passes; a side with no legal action passes, and two passes in a row end the game.
 */
export function applyMove(
    game: TradeRoutesGame,
    side: Side,
    move: TradeRoutesMove,
): TradeRoutesGame {
    if (game.outcome || game.turn !== side || !isLegal(game, side, move)) {
        return game;
    }
    const next: TradeRoutesGame = {
        ...game,
        player: cloneSide(game.player),
        opponent: cloneSide(game.opponent),
        passes: 0,
    };
    const me = next[side];
    const wasOpening = isOpening(me);

    if (move.kind === 'disband') {
        me.fleets[move.fleet] = [];
    } else {
        const card = me.hand.find(c => c.id === move.cardId)!;
        me.hand = me.hand.filter(c => c.id !== move.cardId);
        if (move.kind === 'play') {
            const fleet = next[move.side].fleets[move.fleet]!;
            if (isNumberCard(card)) {
                fleet.push({ card, faces: [] });
            } else {
                const target = fleet[move.target!]!;
                if (card.rank === 'J') {
                    fleet.splice(move.target!, 1);
                } else {
                    target.faces.push(card);
                    if (card.rank === 'JK') {
                        storm(next, target.card);
                    }
                }
            }
        }
    }

    me.turns++;
    if (!wasOpening && me.deck.length > 0) {
        me.hand.push(me.deck[0]!);
        me.deck = me.deck.slice(1);
    }

    next.outcome = finalOutcome(next);
    next.turn = other(side);
    while (!next.outcome && legalMoves(next, next.turn).length === 0) {
        next.passes++;
        if (next.passes >= 2) {
            next.outcome = outcomeByStanding(next);
        }
        next.turn = other(next.turn);
    }
    return next;
}

/** Caps returned at the end (the bet was taken when the game started). */
export function tradeRoutesPayout(game: TradeRoutesGame): number {
    switch (game.outcome) {
        case 'win':
            return game.bet * 2;
        case 'draw':
            return game.bet;
        default:
            return 0;
    }
}

// --- The computer's play: the legal action that leaves the best table, one move ahead ---

const READY_SCORE = 100;
const WIN_SCORE = 10_000;

/** How far a value is from the 21–26 window; going over counts more than staying under. */
const distance = (value: number) =>
    value < MIN_CARGO ? MIN_CARGO - value : value > MAX_CARGO ? (value - MAX_CARGO) * 1.5 : 0;

function evaluate(game: TradeRoutesGame, side: Side): number {
    if (game.outcome) {
        const won = (game.outcome === 'win') === (side === 'player');
        return game.outcome === 'draw' ? 0 : won ? WIN_SCORE : -WIN_SCORE;
    }
    let score = 0;
    for (let index = 0; index < 3; index++) {
        const winner = routeWinner(game, index);
        if (winner) {
            score += winner === side ? READY_SCORE : -READY_SCORE;
        }
        score -= distance(fleetValue(game[side].fleets[index]!)) * 2;
        score += distance(fleetValue(game[other(side)].fleets[index]!));
    }
    return score;
}

/** Face cards are worth keeping; a discard throws the least useful card. */
const keepValue = (card: Card) =>
    card.rank === 'JK'
        ? 8
        : card.rank === 'K'
          ? 7
          : card.rank === 'J'
            ? 6
            : card.rank === 'Q'
              ? 4
              : 0;

export function chooseMove(game: TradeRoutesGame, side: Side, rng: Rng = Math.random) {
    let best: TradeRoutesMove | null = null;
    let bestScore = -Infinity;
    for (const move of legalMoves(game, side)) {
        let score = evaluate(applyMove(game, side, move), side);
        if (move.kind === 'discard') {
            const card = game[side].hand.find(c => c.id === move.cardId)!;
            score -= 5 + keepValue(card);
        } else if (move.kind === 'disband') {
            score -= 10;
        }
        // A pinch of chance among equal choices
        score += rng() * 0.5;
        if (score > bestScore) {
            bestScore = score;
            best = move;
        }
    }
    return best;
}
