import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import {
    type BlackjackHand,
    type BlackjackOutcome,
    type Card,
    deal,
    double,
    handValue,
    hit,
    payout,
    stand,
} from '@/features/minigames/blackjack.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import CapsAmount from '@/app/minigames/CapsAmount.tsx';
import PlayingCard from '@/app/minigames/PlayingCard.tsx';
import { BetField, useCapsTable } from '@/app/minigames/useCapsTable.tsx';

const OUTCOME_KEYS: Record<BlackjackOutcome, string> = {
    blackjack: 'gambleBlackjack',
    win: 'gambleOpposedWon',
    push: 'blackjackOutcomePush',
    lose: 'blackjackOutcomeLose',
    bust: 'blackjackOutcomeBust',
};

/**
 * A blackjack table for caps, laid out like the other popups: the two hands, the bet, the
 * result row; Deal, Hit, Stand and Double sit in the footer. The bet leaves the caps when the
 * hand is dealt (and again when doubling); the payout comes back when the hand ends. Closing in
 * the middle of a hand returns its bet.
 */
function BlackjackPopup({ onClose }: Readonly<{ onClose: () => void }>) {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const table = useCapsTable<BlackjackHand>({
        payout,
        isLoss: hand => hand.outcome === 'lose' || hand.outcome === 'bust',
    });
    const { game: hand, update } = table;
    const inPlay = !!hand && !hand.outcome;

    const doubleDown = () => {
        if (!hand) {
            return;
        }
        table.takeCaps(hand.bet);
        update(double(hand));
    };

    const canDouble = inPlay && hand.player.length === 2 && character.caps >= hand.bet;

    return (
        <BasePopup
            title="gambleBlackjack"
            onClose={() => table.close(onClose)}
            footerChildren={
                inPlay ? (
                    <>
                        <Button variant="primary" grow onClick={() => update(hit(hand))}>
                            {t('blackjackHit')}
                        </Button>
                        <Button grow onClick={() => update(stand(hand))}>
                            {t('blackjackStand')}
                        </Button>
                        <Button grow disabled={!canDouble} onClick={doubleDown}>
                            {t('blackjackDouble')}
                        </Button>
                    </>
                ) : (
                    <Button
                        variant="primary"
                        grow
                        disabled={!table.betValid}
                        onClick={() => table.start(deal)}
                    >
                        {t('blackjackDeal')}
                    </Button>
                )
            }
        >
            <Hand
                label={t('blackjackDealer')}
                cards={hand?.dealer}
                // The second card stays face down while the player decides
                hideSecond={inPlay}
            />
            <Hand label={t('you')} cards={hand?.player} />

            <hr />

            <BetField
                id="blackjack-bet"
                value={inPlay ? hand.bet : table.bet}
                valid={table.betValid}
                disabled={inPlay}
                onChange={table.setBet}
            />
            <span className="h5">{t('blackjackRules')}</span>

            <hr />

            {hand && (
                // This hand alone: its bet while in play (closing returns it), then its outcome
                <div className="row l-spaceBetween">
                    <span className="h4" role="status">
                        {hand.outcome
                            ? t(OUTCOME_KEYS[hand.outcome]) +
                              (hand.outcome === 'blackjack' ? '!' : '')
                            : t('gamesInPlay')}
                    </span>
                    {hand.outcome ? (
                        <CapsAmount value={table.result(hand)} small />
                    ) : (
                        <CapsAmount value={hand.bet} small signed={false} />
                    )}
                </div>
            )}
            <div className="row l-spaceBetween">
                <span className="h2">{t('total')}</span>
                {/* Every finished hand since the popup opened */}
                <CapsAmount value={table.total} />
            </div>
        </BasePopup>
    );
}

/** One side of the table: name and total on the left, the cards on the right. */
function Hand({
    label,
    cards,
    hideSecond = false,
}: Readonly<{ label: string; cards: Card[] | undefined; hideSecond?: boolean }>) {
    const shown = hideSecond ? cards?.slice(0, 1) : cards;
    return (
        <div className="row l-spaceBetween blackjack__hand">
            <span className="stack no-gap blackjack__side">
                <span className="h5">{label}</span>
                <span className="h2">{shown ? handValue(shown) : '–'}</span>
            </span>
            <span className="blackjack__cards">
                {cards ? (
                    cards.map((card, index) => (
                        <PlayingCard
                            // eslint-disable-next-line react/no-array-index-key -- cards never reorder
                            key={index}
                            card={card}
                            hidden={hideSecond && index === 1}
                        />
                    ))
                ) : (
                    <>
                        <PlayingCard hidden />
                        <PlayingCard hidden />
                    </>
                )}
            </span>
        </div>
    );
}

export default BlackjackPopup;
