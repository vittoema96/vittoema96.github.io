import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { SoundManager } from '@/services/SoundManager.ts';

/** A game played for caps: its bet, and its outcome once it ended. */
type CapsGame = { bet: number; outcome?: string | null | undefined };

/**
 * The caps side of a table game (Blackjack, Trade Routes): the bet, the game on the table, the
 * payout when it ends, the total since the popup opened. The bet leaves the caps when a game
 * starts; closing in the middle of a game returns it.
 */
export function useCapsTable<G extends CapsGame>({
    payout,
    isLoss,
}: {
    /** Caps paid back when the game ends (bet included); 0 for a loss. */
    payout: (game: G) => number;
    isLoss: (game: G) => boolean;
}) {
    const { character, updateCharacter } = useCharacter();
    const [bet, setBet] = useInputNumberState(Math.min(5, character.caps));
    const [game, setGame] = useState<G | null>(null);
    /** Caps won or lost in the games before this one, while the popup stays open. */
    const [earlier, setEarlier] = useState(0);

    const betValue = bet === '' ? 0 : bet;
    const betValid = betValue >= 0 && betValue <= character.caps;

    /** Caps won or lost by a finished game; 0 while it is played (its bet is only at stake). */
    const result = (played: G) => (played.outcome ? payout(played) - played.bet : 0);

    /** Takes caps from the character for a bet (the start, a double). */
    const takeCaps = (amount: number) => {
        if (amount > 0) {
            updateCharacter(prev => ({ caps: Math.max(0, prev.caps - amount) }));
        }
    };

    /** Shows the new table; when the game ends, pays out. */
    const update = (next: G) => {
        setGame(next);
        if (next.outcome) {
            SoundManager.play(isLoss(next) ? 'error' : 'confirm');
            const won = payout(next);
            if (won > 0) {
                updateCharacter(prev => ({ caps: prev.caps + won }));
            }
        }
    };

    /** Starts a new game with the current bet. */
    const start = (newGame: (bet: number) => G) => {
        if (game) {
            setEarlier(prev => prev + result(game));
        }
        takeCaps(betValue);
        update(newGame(betValue));
    };

    // Read at close time: the close animation runs after the click, and the game may end meanwhile
    const latest = useRef(game);
    latest.current = game;
    /** A game left unfinished is called off: its bet comes back. */
    const close = (onClose: () => void) => {
        const open = latest.current;
        if (open && !open.outcome && open.bet > 0) {
            updateCharacter(prev => ({ caps: prev.caps + open.bet }));
        }
        onClose();
    };

    return {
        bet,
        setBet,
        betValid,
        game,
        update,
        start,
        takeCaps,
        close,
        result,
        /** Every finished game since the popup opened. */
        total: earlier + (game ? result(game) : 0),
    };
}

/** The bet input of a table game. */
export function BetField({
    id,
    value,
    valid,
    disabled = false,
    onChange,
}: Readonly<{
    id: string;
    value: number | '';
    valid: boolean;
    disabled?: boolean;
    onChange: (value: string) => void;
}>) {
    const { t } = useTranslation();
    const { character } = useCharacter();
    return (
        <FormGrid>
            <Field label={t('gamesBet')} htmlFor={id}>
                <input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={character.caps}
                    value={value}
                    disabled={disabled}
                    className={valid ? undefined : 'text-failure'}
                    onChange={e => onChange(e.target.value)}
                />
            </Field>
        </FormGrid>
    );
}
