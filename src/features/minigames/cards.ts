// What the card and arcade minigames share: the French deck and an injectable random source.

export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

export type Suit = (typeof SUITS)[number];

/** A random number in [0, 1); injectable so tests can fix the cards. */
export type Rng = () => number;

/** Fisher–Yates, in place; returns the same array. */
export function shuffle<T>(items: T[], rng: Rng = Math.random): T[] {
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [items[i], items[j]] = [items[j]!, items[i]!];
    }
    return items;
}
