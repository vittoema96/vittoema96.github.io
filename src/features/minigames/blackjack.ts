// Real blackjack against the dealer: one 52-card deck, shuffled for every hand. The dealer
// stands on every 17. A natural blackjack pays 3:2, a win 1:1, a push returns the bet.
// Double: the bet doubles, one more card, then the dealer plays. No split, no insurance.

import { RANKS, type Rng, shuffle, type Suit, SUITS } from '@/features/minigames/cards.ts';

export type Card = { rank: (typeof RANKS)[number]; suit: Suit };

export type BlackjackOutcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust';

export type BlackjackHand = {
    deck: Card[];
    player: Card[];
    dealer: Card[];
    bet: number;
    doubled: boolean;
    /** null while the player is still deciding. */
    outcome: BlackjackOutcome | null;
};

export function newDeck(rng: Rng = Math.random): Card[] {
    return shuffle(
        SUITS.flatMap(suit => RANKS.map(rank => ({ rank, suit }))),
        rng,
    );
}

/** Best total of a hand: each ace counts 11 unless that would bust. */
export function handValue(cards: readonly Card[]): number {
    let total = 0;
    let aces = 0;
    for (const card of cards) {
        if (card.rank === 'A') {
            aces++;
            total += 11;
        } else if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') {
            total += 10;
        } else {
            total += Number(card.rank);
        }
    }
    while (total > 21 && aces > 0) {
        total -= 10;
        aces--;
    }
    return total;
}

export const isBlackjack = (cards: readonly Card[]) =>
    cards.length === 2 && handValue(cards) === 21;

function draw(hand: BlackjackHand): Card {
    const card = hand.deck[0];
    if (!card) {
        throw new Error('Empty deck');
    }
    hand.deck = hand.deck.slice(1);
    return card;
}

/** Deals two cards each; a natural blackjack on either side ends the hand at once. */
export function deal(bet: number, rng: Rng = Math.random): BlackjackHand {
    const hand: BlackjackHand = {
        deck: newDeck(rng),
        player: [],
        dealer: [],
        bet,
        doubled: false,
        outcome: null,
    };
    hand.player.push(draw(hand));
    hand.dealer.push(draw(hand));
    hand.player.push(draw(hand));
    hand.dealer.push(draw(hand));
    const playerNatural = isBlackjack(hand.player);
    const dealerNatural = isBlackjack(hand.dealer);
    if (playerNatural || dealerNatural) {
        hand.outcome =
            playerNatural && dealerNatural ? 'push' : playerNatural ? 'blackjack' : 'lose';
    }
    return hand;
}

export function hit(hand: BlackjackHand): BlackjackHand {
    if (hand.outcome) {
        return hand;
    }
    const next = { ...hand, player: [...hand.player] };
    next.player.push(draw(next));
    if (handValue(next.player) > 21) {
        next.outcome = 'bust';
    }
    return next;
}

/** The dealer draws to 17 or more, then the totals are compared. */
export function stand(hand: BlackjackHand): BlackjackHand {
    if (hand.outcome) {
        return hand;
    }
    const next = { ...hand, dealer: [...hand.dealer] };
    while (handValue(next.dealer) < 17) {
        next.dealer.push(draw(next));
    }
    const player = handValue(next.player);
    const dealer = handValue(next.dealer);
    next.outcome = dealer > 21 || player > dealer ? 'win' : player === dealer ? 'push' : 'lose';
    return next;
}

/** Only on the first two cards: the bet doubles, one card, then the dealer plays. */
export function double(hand: BlackjackHand): BlackjackHand {
    if (hand.outcome || hand.player.length !== 2) {
        return hand;
    }
    const drawn = hit({ ...hand, bet: hand.bet * 2, doubled: true });
    return drawn.outcome ? drawn : stand(drawn);
}

/** Caps returned to the player at the end of the hand (the bet was taken when dealt). */
export function payout(hand: BlackjackHand): number {
    switch (hand.outcome) {
        case 'blackjack':
            return hand.bet + Math.floor((hand.bet * 3) / 2);
        case 'win':
            return hand.bet * 2;
        case 'push':
            return hand.bet;
        default:
            return 0;
    }
}
