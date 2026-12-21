import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useGroupAp } from '@/app/party/groupAp.tsx';
import { rollD20 } from '@/app/dice/diceUtils.ts';
import { D20Dice } from '@/app/dice/dice.tsx';
import {
    D20_BET_AP,
    D20_QUARTERS,
    type D20BetType,
    GAMBLING_GAMES,
    type GamblingGame,
    type GamblingGameId,
    gamblingResult,
    HOMEBREW_GAMES,
    HOMEBREW_STAKES,
    type HomebrewStake,
    homebrewResult,
    isD20BetWon,
    matchingStake,
    opposedResult,
} from '@/features/minigames/gambling.ts';
import type { SkillType } from '@/features/character/model/skills.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import CapsAmount from '@/app/minigames/CapsAmount.tsx';

/** A d20 bet as one select value: the type and the guess (parity 0/1, quarter 0-3, exact). */
type BetOption = { value: string; type: D20BetType; guess: number };
const BET_OPTIONS: readonly BetOption[] = [
    { value: 'even', type: 'parity', guess: 0 },
    { value: 'odd', type: 'parity', guess: 1 },
    ...D20_QUARTERS.map((_, index) => ({
        value: `q${index}`,
        type: 'quarter' as const,
        guess: index,
    })),
    { value: 'exact', type: 'exact', guess: 0 },
];

/**
 * A hand: the game and stake it was played with, and its roll: a test (with its successes, for
 * opposed games) or a d20 bet (with the number).
 */
type Outcome = {
    game: GamblingGame;
    stake: number;
    /** Homebrew: how many times the bet a win pays. */
    multiplier?: number;
    complications?: number;
    won: boolean;
    apGained: number;
    successes?: number;
    roll?: number;
};

/**
 * Games of chance with the tabletop rules (Royal Flush, New Vegas DLC): the game, the stake and
 * the test, laid out like the other popups. Play rolls a hand: a test game opens the d20 popup
 * with Luck, and its outcome comes back here; craps and roulette roll a d20 bet right here (no stake: a right guess wins AP). A win
 * can buy Double Downs with AP (not in the games that win The Pot), Alternative Bets (an item
 * from the other players) and Favors (owed by another gambler), which the GM applies. In an opposed game (Caravan)
 * the GM enters the opponent's successes. A hand is settled when the next one is played or the
 * popup closes; the total counts every hand since the popup opened.
 * With the homebrew rules the games are types of game, and a stake level is a preset that fills
 * in the successes needed and the complication range, and empties the bet to suggest its caps;
 * each stays editable, and the level shows as chosen only while the values (and a bet, once
 * entered) fit it. A win pays the bet times the multiplier (×2).
 */
function GamblingPopup({
    onClose,
    homebrew = false,
}: Readonly<{ onClose: () => void; homebrew?: boolean }>) {
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();
    const { showD20Popup } = usePopup();
    const groupAp = useGroupAp();

    const games = homebrew ? HOMEBREW_GAMES : GAMBLING_GAMES;
    const [gameId, setGameId] = useState<GamblingGameId>(games[0]!.id);
    const game = games.find(g => g.id === gameId)!;
    const [skill, setSkill] = useState<SkillType>(
        games[0]!.kind === 'test' ? games[0]!.skills[0]! : 'barter',
    );
    // Homebrew starts with no bet: the stake level suggests one
    const [stake, setStake] = useInputNumberState(homebrew ? '' : Math.min(10, character.caps));
    const [difficulty, setDifficulty] = useState(1);
    const [complicationFrom, setComplicationFrom] = useState(20);
    const [multiplier, setMultiplier] = useState(2);
    const [bet, setBet] = useState<BetOption>(BET_OPTIONS[0]!);
    const [exactNumber, setExactNumber] = useInputNumberState(10);
    const [outcome, setOutcome] = useState<Outcome | null>(null);
    const [doubleDowns, setDoubleDowns] = useState(0);
    // The other AP spends of a win: an item, a favor (for the GM to apply; no caps change)
    // Once each: only Double Down may be chosen several times
    const [alternativeBet, setAlternativeBet] = useState(false);
    const [favor, setFavor] = useState(false);
    const [opponentSuccesses, setOpponentSuccesses] = useState(0);
    /** Caps won or lost in the hands already settled. */
    const [earlierHands, setEarlierHands] = useState(0);

    // The last hand, until it is settled
    const played = outcome?.game;
    const opposed = played?.kind === 'test' && !!played.opposed;
    const pot = played?.kind === 'test' && !!played.pot;
    const result = !outcome
        ? null
        : opposed
          ? opposedResult(outcome.successes ?? 0, opponentSuccesses)
          : outcome.won
            ? 'won'
            : 'lost';
    // A win with the tabletop rules can buy extras with AP; The Pot cannot grow in caps
    // Craps and roulette stake nothing and win only AP, so there is nothing to spend them on here
    const canSpendAp = result === 'won' && !homebrew && played?.kind === 'test';
    const canDoubleDown = canSpendAp && !pot;
    const apSpent = canSpendAp
        ? (canDoubleDown ? doubleDowns : 0) + Number(alternativeBet) + Number(favor)
        : 0;
    // AP the pool can still pay (null without a group pool: no limit)
    const apLeft = groupAp.available === null ? null : groupAp.available - apSpent;
    /** Whether `ap` more can be paid. */
    const affordable = (ap: number) => apLeft === null || ap <= apLeft;
    const capsChange = !result
        ? 0
        : homebrew
          ? homebrewResult(outcome!.stake, result, outcome!.multiplier)
          : gamblingResult(outcome!.stake, result, canDoubleDown ? doubleDowns : 0, pot);

    const stakeValue = stake === '' ? 0 : stake;
    // The caps once the last hand is settled
    const stakeValid = stakeValue >= 0 && stakeValue <= character.caps + capsChange;
    const exactValid = exactNumber !== '' && exactNumber >= 1 && exactNumber <= 20;

    const selectGame = (id: GamblingGameId) => {
        setGameId(id);
        const next = games.find(g => g.id === id)!;
        if (next.kind === 'test') {
            setSkill(next.skills[0]!);
            // Homebrew: the difficulty comes from the stakes
            if (!homebrew) {
                setDifficulty(next.difficulty);
            }
        }
    };

    // The preset the current values fit, if any
    const stakeLevel = homebrew
        ? matchingStake(difficulty, complicationFrom, stake === '' ? undefined : stake)
        : undefined;

    /** Fills in a preset: successes and complication range; the bet is left to suggest. */
    const applyStakeLevel = (level: HomebrewStake) => {
        setDifficulty(level.difficulty);
        setComplicationFrom(level.complicationFrom);
        setStake('');
    };

    /** Pays or collects the last hand: Close or a new hand cannot undo a loss. */
    const settle = () => {
        if (!outcome) {
            return;
        }
        if (apSpent > 0) {
            groupAp.spend(apSpent);
        }
        // Updater: the caps may have changed while the popup was open
        updateCharacter(prev => ({ caps: Math.max(0, prev.caps + capsChange) }));
        setEarlierHands(prev => prev + capsChange);
        setOutcome(null);
        setDoubleDowns(0);
        setAlternativeBet(false);
        setFavor(false);
        setOpponentSuccesses(0);
    };

    const play = () => {
        settle();
        const hand = {
            game,
            // Craps and roulette: no stake, a right guess wins AP
            stake: game.kind === 'dice' ? 0 : stakeValue,
            ...(homebrew ? { multiplier } : {}),
        };
        if (game.kind === 'test') {
            showD20Popup({
                skillId: skill,
                specialOverride: 'luck',
                difficulty,
                complicationFrom: homebrew ? complicationFrom : undefined,
                // Rerolls in the d20 popup update the outcome
                onResult: ({ success, apGained, successes, complications }) =>
                    setOutcome({ ...hand, won: success, apGained, successes, complications }),
            });
            return;
        }
        const value = rollD20();
        const guess = bet.type === 'exact' ? Number(exactNumber) : bet.guess;
        const won = isD20BetWon(bet.type, guess, value);
        if (won) {
            groupAp.gain(D20_BET_AP[bet.type]);
        }
        setOutcome({ ...hand, won, apGained: won ? D20_BET_AP[bet.type] : 0, roll: value });
    };

    const close = () => {
        settle();
        onClose();
    };

    const betLabel = (option: BetOption) => {
        // The AP are the prize, not a cost: "Even → +1 AP"
        const prize = t('gambleBetPrize', { ap: D20_BET_AP[option.type] });
        if (option.type === 'parity') {
            return `${t(option.guess === 0 ? 'gambleEven' : 'gambleOdd')} → ${prize}`;
        }
        if (option.type === 'quarter') {
            const [from, to] = D20_QUARTERS[option.guess]!;
            return `${from}–${to} → ${prize}`;
        }
        return `${t('gambleExact')} → ${prize}`;
    };

    return (
        <BasePopup
            title={homebrew ? 'gamesHomebrew' : 'gambleTitle'}
            onClose={close}
            footerChildren={
                // A tie in an opposed game is simply played again
                <Button
                    variant="primary"
                    grow
                    disabled={
                        game.kind === 'dice'
                            ? bet.type === 'exact' && !exactValid
                            : stake === '' || !stakeValid
                    }
                    onClick={play}
                >
                    {t('gamblePlay')}
                </Button>
            }
        >
            <FormGrid>
                <Field label={t('gambleGame')} htmlFor="gamble-game">
                    <select
                        id="gamble-game"
                        value={gameId}
                        onChange={e => selectGame(e.target.value as GamblingGameId)}
                    >
                        {games.map(option => (
                            <option key={option.id} value={option.id}>
                                {t(option.id)}
                            </option>
                        ))}
                    </select>
                </Field>
                {homebrew && (
                    // Presets: a tap fills in the fields below, which stay editable
                    <Field label={t('gambleStakeLevel')} layout="stacked" fullWidth>
                        <div className="gamble-popup__presets">
                            {HOMEBREW_STAKES.map(level => (
                                <Button
                                    key={level.id}
                                    size="s"
                                    grow
                                    active={stakeLevel === level}
                                    aria-pressed={stakeLevel === level}
                                    onClick={() => applyStakeLevel(level)}
                                >
                                    {t(level.id)}
                                </Button>
                            ))}
                        </div>
                    </Field>
                )}
                {game.kind === 'test' && (
                    <Field label={t('gambleStake')} htmlFor="gamble-stake">
                        <input
                            id="gamble-stake"
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={Math.max(0, character.caps + capsChange)}
                            value={stake}
                            // The caps the stake level suggests
                            placeholder={stakeLevel ? capsRange(stakeLevel) : undefined}
                            className={stakeValid ? undefined : 'text-failure'}
                            onChange={e => setStake(e.target.value)}
                        />
                    </Field>
                )}
                {game.kind === 'test' ? (
                    <>
                        <Field label={t('skill')} htmlFor="gamble-skill">
                            <select
                                id="gamble-skill"
                                value={skill}
                                disabled={game.skills.length < 2}
                                onChange={e => setSkill(e.target.value as SkillType)}
                            >
                                {game.skills.map(option => (
                                    <option key={option} value={option}>
                                        {t('luck')} + {t(option)}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field label={t('difficulty')}>
                            <Stepper
                                label={t('difficulty')}
                                value={difficulty}
                                min={0}
                                max={homebrew ? 10 : 5}
                                onChange={next => setDifficulty(next)}
                            />
                        </Field>
                        {homebrew && (
                            <>
                                <Field label={t('gambleComplicationFrom')}>
                                    <Stepper
                                        label={t('gambleComplicationFrom')}
                                        value={complicationFrom}
                                        min={10}
                                        max={20}
                                        onChange={next => setComplicationFrom(next)}
                                    />
                                </Field>
                                <Field label={t('gambleMultiplier')}>
                                    <Stepper
                                        label={t('gambleMultiplier')}
                                        value={multiplier}
                                        min={2}
                                        max={20}
                                        onChange={next => setMultiplier(next)}
                                    />
                                </Field>
                            </>
                        )}
                    </>
                ) : (
                    <>
                        <Field label={t('gambleBet')} htmlFor="gamble-bet">
                            <select
                                id="gamble-bet"
                                value={bet.value}
                                onChange={e =>
                                    setBet(BET_OPTIONS.find(o => o.value === e.target.value)!)
                                }
                            >
                                {BET_OPTIONS.map(option => (
                                    <option key={option.value} value={option.value}>
                                        {betLabel(option)}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        {bet.type === 'exact' && (
                            <Field label={t('gambleNumber')} htmlFor="gamble-number">
                                <input
                                    id="gamble-number"
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    max={20}
                                    value={exactNumber}
                                    onChange={e => setExactNumber(e.target.value)}
                                />
                            </Field>
                        )}
                    </>
                )}
            </FormGrid>
            {game.kind === 'dice' && <span className="h5">{t('gambleDiceHint')}</span>}

            <hr />

            {/* The roll and its result, then what it is worth */}
            <div className="row l-spaceBetween gamble-popup__outcome">
                {outcome?.roll !== undefined && (
                    // Colored by the bet, not by the face: success when guessed, failure when not
                    <D20Dice
                        value={outcome.roll}
                        isActive={false}
                        isRerolled={false}
                        maxCritical={outcome.won ? 20 : 0}
                        minComplication={outcome.won ? 21 : 0}
                    />
                )}
                <span className="h3">
                    {!result
                        ? t('gambleNotRolled')
                        : result === 'tie'
                          ? t('gambleTie')
                          : opposed
                            ? t(result === 'won' ? 'gambleOpposedWon' : 'gambleOpposedLost')
                            : t(result === 'won' ? 'rollSucceeded' : 'rollFailed')}
                </span>
                {!!outcome?.complications && (
                    <span className="h5 text-failure">
                        {t('gambleComplications', { count: outcome.complications })}
                    </span>
                )}
                {outcome && outcome.apGained > 0 && (
                    <span className="h5">
                        +{outcome.apGained} {t('ap')}
                    </span>
                )}
            </div>
            {result === 'lost' && !homebrew && played?.kind === 'test' && (
                // The rules leave it to the GM: the stake is the least you lose
                <span className="h5">{t('gambleLoserNote')}</span>
            )}
            {outcome && opposed && (
                // The GM rolls the same test for the opponent
                <div className="row l-distributed l-lastSmall">
                    <span>{t('gambleOpponentSuccesses')}</span>
                    <Stepper
                        label={t('gambleOpponentSuccesses')}
                        value={opponentSuccesses}
                        min={0}
                        max={10}
                        onChange={next => setOpponentSuccesses(next)}
                    />
                </div>
            )}
            {canSpendAp && (
                // AP spends of a win: what the caps come back as, then items and favors
                <div className="stack gamble-popup__spends">
                    {canDoubleDown && (
                        <div className="row gamble-popup__double-downs">
                            {DOUBLE_DOWN_STEPS.map(count => (
                                <Button
                                    key={count}
                                    size="s"
                                    grow
                                    active={doubleDowns === count}
                                    aria-pressed={doubleDowns === count}
                                    disabled={!affordable(count - doubleDowns)}
                                    title={count > 0 ? `${count} ${t('ap')}` : undefined}
                                    onClick={() => setDoubleDowns(count)}
                                >
                                    ×{returnMultiplier(count)}
                                </Button>
                            ))}
                        </div>
                    )}
                    <div className="row gamble-popup__extras">
                        {(
                            [
                                ['gambleAddItem', alternativeBet, setAlternativeBet],
                                ['gambleAddFavor', favor, setFavor],
                            ] as const
                        ).map(([label, chosen, set]) => (
                            // A second tap takes it back
                            <Button
                                key={label}
                                size="s"
                                active={chosen}
                                aria-pressed={chosen}
                                disabled={!chosen && !affordable(1)}
                                onClick={() => set(!chosen)}
                            >
                                {t(label)}
                            </Button>
                        ))}
                        <span className="h5 gamble-popup__spends-ap">
                            {apSpent}
                            {groupAp.available !== null && `/${groupAp.available}`} {t('ap')}
                        </span>
                    </div>
                </div>
            )}
            {outcome && played?.kind === 'test' && (
                // This hand alone (craps and roulette win no caps); the total below counts every
                // hand since the popup opened
                <div className="row l-spaceBetween">
                    <span className="h4">{t('gambleHand')}</span>
                    <CapsAmount value={capsChange} small />
                </div>
            )}
            <div className="row l-spaceBetween">
                <span className="h2">{t('total')}</span>
                <CapsAmount value={earlierHands + capsChange} />
            </div>
        </BasePopup>
    );
}

export default GamblingPopup;

/** Double Downs offered: none (the stake is paid once more) and 1-3 AP. */
const DOUBLE_DOWN_STEPS = [0, 1, 2, 3] as const;

/** What a win returns, in stakes: 2 (the stake and one more), then +1, +½, +¼ for each Double Down. */
const returnMultiplier = (doubleDowns: number) => 4 - 2 * 0.5 ** doubleDowns;

/** The caps a stake level suggests, e.g. "21–40" or "81+". */
const capsRange = (level: HomebrewStake) =>
    level.maxCaps === undefined ? `${level.minCaps}+` : `${level.minCaps}–${level.maxCaps}`;

/** The same popup with the homebrew rules. */
export function HomebrewGamblingPopup({ onClose }: Readonly<{ onClose: () => void }>) {
    return <GamblingPopup onClose={onClose} homebrew />;
}
