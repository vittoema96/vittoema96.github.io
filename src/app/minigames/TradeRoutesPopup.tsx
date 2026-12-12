import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import {
    applyMove,
    type Card,
    chooseMove,
    type Fleet,
    fleetDirection,
    fleetSuit,
    fleetValue,
    isNumberCard,
    isOpening,
    isReady,
    legalMoves,
    newGame,
    OPENING_TURNS,
    routeWinner,
    type Side,
    type TradeRoutesGame,
    type TradeRoutesMove,
    type TradeRoutesOutcome,
    tradeRoutesPayout,
} from '@/features/minigames/tradeRoutes.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { SoundManager } from '@/services/SoundManager.ts';
import CapsAmount from '@/app/minigames/CapsAmount.tsx';
import PlayingCard, { cardText, isRed } from '@/app/minigames/PlayingCard.tsx';

const OUTCOME_KEYS: Record<TradeRoutesOutcome, string> = {
    win: 'tradeRoutesOutcomeWin',
    lose: 'tradeRoutesOutcomeLose',
    draw: 'tradeRoutesOutcomeDraw',
};
const OPPONENT_DELAY_MS = 800;
/** The six names carved on the caravan table, one per caravan: three per side. */
const FLEET_NAMES: Record<Side, readonly [string, string, string]> = {
    player: ['Boneyard', 'Redding', 'Shady Sands'],
    opponent: ['Dayglow', 'New Reno', 'The Hub'],
};
const ROUTES = [0, 1, 2] as const;

/**
 * Trade routes against the computer, for caps: the opponent's fleets on top, the route status in
 * the middle, the player's fleets and hand below. Tap a card of the hand, then the fleet (number
 * cards) or the card on the table (face cards and Jokers) to play it; Discard is in the footer,
 * each fleet has its disband button. The bet leaves the caps at the start; a win pays double, a
 * draw returns it, and so does closing before the game ends.
 */
function TradeRoutesPopup({ onClose }: Readonly<{ onClose: () => void }>) {
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();
    const [bet, setBet] = useInputNumberState(Math.min(5, character.caps));
    const [game, setGame] = useState<TradeRoutesGame | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [opponentLog, setOpponentLog] = useState<string | null>(null);
    /** Caps won or lost in the games before this one, while the popup stays open. */
    const [earlierGames, setEarlierGames] = useState(0);

    const inPlay = !!game && !game.outcome;
    const betValue = bet === '' ? 0 : bet;
    const betValid = betValue >= 0 && betValue <= character.caps;

    /** Describes an action, for the line that tells what the opponent did. */
    const describe = (before: TradeRoutesGame, side: Side, move: TradeRoutesMove) => {
        if (move.kind === 'disband') {
            return t('tradeRoutesLogDisband', { name: FLEET_NAMES[side][move.fleet] });
        }
        const card = before[side].hand.find(c => c.id === move.cardId)!;
        if (move.kind === 'discard') {
            return t('tradeRoutesLogDiscard', { card: cardText(card) });
        }
        const route = FLEET_NAMES[move.side][move.fleet];
        if (move.target === undefined) {
            return `${cardText(card)} → ${route}`;
        }
        const target = before[move.side].fleets[move.fleet]![move.target]!.card;
        return `${cardText(card)} → ${cardText(target)} (${route})`;
    };

    /** Shows the new table; when the game ends, pays out. */
    const update = (next: TradeRoutesGame) => {
        setGame(next);
        if (next.outcome) {
            SoundManager.play(next.outcome === 'lose' ? 'error' : 'confirm');
            const won = tradeRoutesPayout(next);
            if (won > 0) {
                updateCharacter(prev => ({ caps: prev.caps + won }));
            }
        }
    };

    const start = () => {
        if (game) {
            setEarlierGames(prev => prev + gameResult(game));
        }
        if (betValue > 0) {
            updateCharacter(prev => ({ caps: Math.max(0, prev.caps - betValue) }));
        }
        setSelectedId(null);
        setOpponentLog(null);
        update(newGame(betValue));
    };

    const play = (move: TradeRoutesMove) => {
        if (!game) {
            return;
        }
        setSelectedId(null);
        update(applyMove(game, 'player', move));
    };

    // The opponent thinks for a moment, then acts
    useEffect(() => {
        if (!game || game.outcome || game.turn !== 'opponent') {
            return;
        }
        const timer = setTimeout(() => {
            const move = chooseMove(game, 'opponent');
            if (move) {
                setOpponentLog(describe(game, 'opponent', move));
                update(applyMove(game, 'opponent', move));
            }
        }, OPPONENT_DELAY_MS);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per new table
    }, [game]);

    /** A game left unfinished is called off: its bet comes back. */
    // Read at close time: the close animation runs after the click, and the game may end meanwhile
    const latest = useRef(game);
    latest.current = game;
    const close = () => {
        const open = latest.current;
        if (open && !open.outcome && open.bet > 0) {
            updateCharacter(prev => ({ caps: prev.caps + open.bet }));
        }
        onClose();
    };

    const myTurn = inPlay && game.turn === 'player';
    const moves = myTurn ? legalMoves(game, 'player') : [];
    const selectedMoves = moves.filter(m => m.kind !== 'disband' && m.cardId === selectedId);
    const findPlay = (side: Side, fleet: number, target?: number) =>
        selectedMoves.find(
            m => m.kind === 'play' && m.side === side && m.fleet === fleet && m.target === target,
        );
    const discard = selectedMoves.find(m => m.kind === 'discard');
    const playable = new Set(moves.flatMap(m => (m.kind === 'disband' ? [] : [m.cardId])));

    const status = !game
        ? t('gamesBet')
        : game.outcome
          ? t(OUTCOME_KEYS[game.outcome])
          : game.turn === 'opponent'
            ? t('tradeRoutesOpponentTurn')
            : isOpening(game.player)
              ? t('tradeRoutesOpening', { n: game.player.turns + 1, total: OPENING_TURNS })
              : t('tradeRoutesYourTurn');

    return (
        <BasePopup
            title="gamesTradeRoutes"
            onClose={close}
            footerChildren={
                inPlay ? (
                    <Button grow disabled={!discard} onClick={() => discard && play(discard)}>
                        {t('tradeRoutesDiscard')}
                    </Button>
                ) : (
                    <Button variant="primary" grow disabled={!betValid} onClick={start}>
                        {t('tradeRoutesStart')}
                    </Button>
                )
            }
        >
            <div className="row l-spaceBetween trade-routes__info">
                <span className="h5">{t('tradeRoutesOpponent')}</span>
                <span className="h5">
                    {game
                        ? t('tradeRoutesCards', {
                              hand: game.opponent.hand.length,
                              deck: game.opponent.deck.length,
                          })
                        : ''}
                </span>
            </div>
            <div className="trade-routes__fleets trade-routes__fleets--opponent">
                {ROUTES.map(index => (
                    <FleetColumn
                        key={index}
                        name={FLEET_NAMES.opponent[index]}
                        fleet={game?.opponent.fleets[index] ?? []}
                        targetFor={target => findPlay('opponent', index, target)}
                        onPlay={play}
                    />
                ))}
            </div>

            <div className="trade-routes__routes">
                {ROUTES.map(index => (
                    <RouteStatus key={index} index={index} game={game} />
                ))}
            </div>

            <div className="trade-routes__fleets">
                {ROUTES.map(index => {
                    const fleet = game?.player.fleets[index] ?? [];
                    const cargo = findPlay('player', index, undefined);
                    const disband = moves.find(m => m.kind === 'disband' && m.fleet === index);
                    return (
                        <FleetColumn
                            key={index}
                            name={FLEET_NAMES.player[index]}
                            fleet={fleet}
                            cargo={cargo}
                            targetFor={target => findPlay('player', index, target)}
                            onPlay={play}
                            footer={
                                inPlay && !isOpening(game.player) ? (
                                    <button
                                        type="button"
                                        className={`trade-routes__disband${
                                            selectedId ? ' is-hidden' : ''
                                        }`}
                                        disabled={!disband}
                                        aria-label={t('tradeRoutesDisband', {
                                            name: FLEET_NAMES.player[index],
                                        })}
                                        title={t('tradeRoutesDisband', {
                                            name: FLEET_NAMES.player[index],
                                        })}
                                        onClick={() => disband && play(disband)}
                                    >
                                        <i className="fas fa-trash" aria-hidden="true" />
                                    </button>
                                ) : null
                            }
                        />
                    );
                })}
            </div>

            <div className="row l-spaceBetween trade-routes__info">
                <span className="h5">{t('tradeRoutesYou')}</span>
                <span className="h5">
                    {game ? t('tradeRoutesDeck', { n: game.player.deck.length }) : ''}
                </span>
            </div>
            <div className="trade-routes__hand">
                {game
                    ? game.player.hand.map(card => (
                          <button
                              key={card.id}
                              type="button"
                              className={`trade-routes__hand-card${
                                  selectedId === card.id ? ' is-selected' : ''
                              }`}
                              disabled={!playable.has(card.id)}
                              aria-pressed={selectedId === card.id}
                              aria-label={cardText(card)}
                              onClick={() =>
                                  setSelectedId(prev => (prev === card.id ? null : card.id))
                              }
                          >
                              <PlayingCard card={card} />
                          </button>
                      ))
                    : Array.from({ length: 5 }, (_, i) => <PlayingCard key={i} hidden />)}
            </div>

            <hr />

            {!inPlay && (
                <>
                    <FormGrid>
                        <Field label={t('gamesBet')} htmlFor="trade-routes-bet">
                            <input
                                id="trade-routes-bet"
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={character.caps}
                                value={bet}
                                className={betValid ? undefined : 'text-failure'}
                                onChange={e => setBet(e.target.value)}
                            />
                        </Field>
                    </FormGrid>
                    <span className="h5">{t('tradeRoutesRules')}</span>
                    <hr />
                </>
            )}

            <div className="row l-spaceBetween">
                <span className="stack no-gap">
                    <span className="h3" role="status">
                        {status}
                    </span>
                    {inPlay && opponentLog && (
                        <span className="h5">
                            {t('tradeRoutesOpponentPlayed', { move: opponentLog })}
                        </span>
                    )}
                </span>
                {/* This game alone: its bet while in play (closing returns it), then the result */}
                {game &&
                    (inPlay ? (
                        <span className="stack no-gap trade-routes__stake">
                            <span className="h5">{t('gamesInPlay')}</span>
                            <CapsAmount value={game.bet} small signed={false} />
                        </span>
                    ) : (
                        <CapsAmount value={gameResult(game)} small />
                    ))}
            </div>
            <div className="row l-spaceBetween">
                <span className="h2">{t('total')}</span>
                {/* Every finished game since the popup opened */}
                <CapsAmount value={earlierGames + (game ? gameResult(game) : 0)} />
            </div>
        </BasePopup>
    );
}

/** Caps won or lost by a finished game; 0 while it is played (its bet is only at stake). */
function gameResult(game: TradeRoutesGame): number {
    return game.outcome ? tradeRoutesPayout(game) - game.bet : 0;
}

/**
 * One fleet: value, direction and reference suit, then its cards. A fleet that can take the
 * selected number card is a button; so is each card that can take the selected face card.
 */
function FleetColumn({
    name,
    fleet,
    cargo,
    targetFor,
    onPlay,
    footer,
}: Readonly<{
    name: string;
    fleet: Fleet;
    cargo?: TradeRoutesMove | undefined;
    targetFor: (target: number) => TradeRoutesMove | undefined;
    onPlay: (move: TradeRoutesMove) => void;
    footer?: ReactNode;
}>) {
    const { t } = useTranslation();
    const value = fleetValue(fleet);
    const direction = fleetDirection(fleet);
    const suit = fleetSuit(fleet);
    return (
        <div className={`trade-routes__fleet${cargo ? ' is-target' : ''}`}>
            <span className="trade-routes__fleet-name" title={name}>
                {name}
            </span>
            <button
                type="button"
                className="trade-routes__fleet-head"
                disabled={!cargo}
                aria-label={cargo ? `${t('tradeRoutesPlayHere')}: ${name}` : undefined}
                onClick={() => cargo && onPlay(cargo)}
            >
                <span className={`h3${isReady(value) ? ' trade-routes__ready' : ''}`}>{value}</span>
                <span className="h5">
                    {direction === 'up' ? '↑' : direction === 'down' ? '↓' : ''}
                    <span className={suit === '♥' || suit === '♦' ? 'text-warning' : undefined}>
                        {suit ?? ''}
                    </span>
                </span>
            </button>
            <div className="trade-routes__pile">
                {fleet.map(({ card, faces }, index) => {
                    const move = targetFor(index);
                    return (
                        <button
                            key={card.id}
                            type="button"
                            className={`trade-routes__card${move ? ' is-target' : ''}`}
                            disabled={!move}
                            onClick={() => move && onPlay(move)}
                        >
                            <CardLabel card={card} />
                            {faces.map(face => (
                                <CardLabel key={face.id} card={face} small />
                            ))}
                        </button>
                    );
                })}
            </div>
            {footer}
        </div>
    );
}

function CardLabel({ card, small = false }: Readonly<{ card: Card; small?: boolean }>) {
    const classes = [
        small ? 'trade-routes__face' : undefined,
        isRed(card) ? 'text-warning' : undefined,
        !isNumberCard(card) && !small ? 'h5' : undefined,
    ].filter(Boolean);
    return <span className={classes.join(' ') || undefined}>{cardText(card)}</span>;
}

/**
 * Between the two caravans of a route: who holds it now (▲ the opponent, ▼ the player), = for a
 * tie between two ready caravans, · while nobody is ready.
 */
function RouteStatus({ index, game }: Readonly<{ index: number; game: TradeRoutesGame | null }>) {
    const winner = game ? routeWinner(game, index) : null;
    const tied =
        !!game &&
        !winner &&
        isReady(fleetValue(game.player.fleets[index]!)) &&
        isReady(fleetValue(game.opponent.fleets[index]!));
    return (
        <span
            className={`h5 trade-routes__route${
                winner === 'player'
                    ? ' trade-routes__ready'
                    : winner === 'opponent'
                      ? ' text-failure'
                      : ''
            }`}
            title={`${FLEET_NAMES.opponent[index]} – ${FLEET_NAMES.player[index]}`}
        >
            {winner === 'player' ? '▼' : winner === 'opponent' ? '▲' : tied ? '=' : '·'}
        </span>
    );
}

export default TradeRoutesPopup;
