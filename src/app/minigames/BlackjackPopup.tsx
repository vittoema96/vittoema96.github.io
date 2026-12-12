import { useRef, useState } from 'react';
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
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { SoundManager } from '@/services/SoundManager.ts';
import CapsAmount from '@/app/minigames/CapsAmount.tsx';
import PlayingCard from '@/app/minigames/PlayingCard.tsx';

const OUTCOME_KEYS: Record<BlackjackOutcome, string> = {
    blackjack: 'blackjackOutcomeBlackjack',
    win: 'blackjackOutcomeWin',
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
    const { character, updateCharacter } = useCharacter();
    const [bet, setBet] = useInputNumberState(Math.min(5, character.caps));
    const [hand, setHand] = useState<BlackjackHand | null>(null);
    /** Caps won or lost in the hands before this one, while the popup stays open. */
    const [earlierHands, setEarlierHands] = useState(0);

    const inPlay = !!hand && !hand.outcome;
    const betValue = bet === '' ? 0 : bet;
    const betValid = betValue >= 0 && betValue <= character.caps;

    /** Shows the new hand; when it ends, pays out. */
    const update = (next: BlackjackHand) => {
        setHand(next);
        if (next.outcome) {
            SoundManager.play(
                next.outcome === 'lose' || next.outcome === 'bust' ? 'error' : 'confirm',
            );
            const won = payout(next);
            if (won > 0) {
                updateCharacter(prev => ({ caps: prev.caps + won }));
            }
        }
    };

    const startHand = () => {
        if (hand) {
            setEarlierHands(prev => prev + handResult(hand));
        }
        if (betValue > 0) {
            updateCharacter(prev => ({ caps: Math.max(0, prev.caps - betValue) }));
        }
        update(deal(betValue));
    };

    const doubleDown = () => {
        if (!hand) {
            return;
        }
        if (hand.bet > 0) {
            updateCharacter(prev => ({ caps: Math.max(0, prev.caps - hand.bet) }));
        }
        update(double(hand));
    };

    const canDouble = inPlay && hand.player.length === 2 && character.caps >= hand.bet;

    /** A hand left unfinished is called off: its bet comes back. */
    // Read at close time: the close animation runs after the click, and the hand may end meanwhile
    const latest = useRef(hand);
    latest.current = hand;
    const close = () => {
        const open = latest.current;
        if (open && !open.outcome && open.bet > 0) {
            updateCharacter(prev => ({ caps: prev.caps + open.bet }));
        }
        onClose();
    };

    return (
        <BasePopup
            title="gambleBlackjack"
            onClose={close}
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
                    <Button variant="primary" grow disabled={!betValid} onClick={startHand}>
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
            <Hand label={t('blackjackYou')} cards={hand?.player} />

            <hr />

            <FormGrid>
                <Field label={t('gamesBet')} htmlFor="blackjack-bet">
                    <input
                        id="blackjack-bet"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={character.caps}
                        value={inPlay ? hand.bet : bet}
                        disabled={inPlay}
                        className={betValid ? undefined : 'text-failure'}
                        onChange={e => setBet(e.target.value)}
                    />
                </Field>
            </FormGrid>
            <span className="h5">{t('blackjackRules')}</span>

            <hr />

            {hand && (
                // This hand alone: its bet while in play (closing returns it), then its outcome
                <div className="row l-spaceBetween">
                    <span className="h4" role="status">
                        {hand.outcome ? t(OUTCOME_KEYS[hand.outcome]) : t('gamesInPlay')}
                    </span>
                    {hand.outcome ? (
                        <CapsAmount value={handResult(hand)} small />
                    ) : (
                        <CapsAmount value={hand.bet} small signed={false} />
                    )}
                </div>
            )}
            <div className="row l-spaceBetween">
                <span className="h2">{t('total')}</span>
                {/* Every finished hand since the popup opened */}
                <CapsAmount value={earlierHands + (hand ? handResult(hand) : 0)} />
            </div>
        </BasePopup>
    );
}

/** Caps won or lost by a finished hand; 0 while it is played (its bet is only at stake). */
function handResult(hand: BlackjackHand): number {
    return hand.outcome ? payout(hand) - hand.bet : 0;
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
