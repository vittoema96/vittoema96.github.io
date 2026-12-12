/** A card face: rank and suit; Jokers show a star. Red suits in the warning color. */
export type PlayingCardFace = { rank: string; suit: string | null };

/** One card: rank over suit, red suits in the warning color; face down when hidden. */
function PlayingCard({
    card,
    hidden = false,
}: Readonly<{ card?: PlayingCardFace | undefined; hidden?: boolean }>) {
    if (hidden || !card) {
        return <span className="playing-card playing-card--back" aria-hidden="true" />;
    }
    return (
        <span className={`playing-card${isRed(card) ? ' playing-card--red' : ''}`}>
            <span>{card.rank === 'JK' ? '★' : card.rank}</span>
            <span>{card.suit ?? 'JK'}</span>
        </span>
    );
}

export const isRed = (card: PlayingCardFace) => card.suit === '♥' || card.suit === '♦';

/** Short text of a card, for labels and the log: 7♠, K♥, ★ for Jokers. */
export const cardText = (card: PlayingCardFace) =>
    card.rank === 'JK' ? '★' : `${card.rank}${card.suit ?? ''}`;

export default PlayingCard;
