import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    type DashEntityKind,
    type DashState,
    LANES,
    moveDash,
    newDash,
    PLAYER_ROW,
    ROWS,
    stepDash,
    stepDelay,
} from '@/features/minigames/scavDash.ts';
import { getBestScore, recordScore } from '@/features/minigames/scores.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { SoundManager } from '@/services/SoundManager.ts';

const GAME_ID = 'scavDash';
/** Hazards use Font Awesome; caps use the app's caps icon, as in the header */
const HAZARD_ICONS: Record<Exclude<DashEntityKind, 'caps'>, string> = {
    roach: 'fa-bug',
    mine: 'fa-burst',
};

/**
 * The Scav Dash holotape: score on top, the road, Start in the footer. Touching the left or
 * right half of the road (or the arrow keys, A/D) changes lane. The best score is kept on this
 * device.
 */
function ScavDashPopup({ onClose }: Readonly<{ onClose: () => void }>) {
    const { t } = useTranslation();
    const [state, setState] = useState<DashState | null>(null);
    const [best, setBest] = useState(() => getBestScore(GAME_ID));
    const [newBest, setNewBest] = useState(false);

    const running = !!state?.alive;
    const over = !!state && !state.alive;

    const start = () => {
        setNewBest(false);
        setState(newDash());
    };

    const move = useCallback((direction: -1 | 1) => {
        setState(prev => (prev ? moveDash(prev, direction) : prev));
    }, []);

    // The road moves on its own, faster and faster
    useEffect(() => {
        if (!state?.alive) {
            return;
        }
        const timer = setTimeout(
            () => setState(prev => prev && stepDash(prev)),
            stepDelay(state.steps),
        );
        return () => clearTimeout(timer);
    }, [state]);

    // A run that just ended: keep the score if it is the best
    useEffect(() => {
        if (state && !state.alive) {
            SoundManager.play('error');
            if (recordScore(GAME_ID, state.score)) {
                setBest(state.score);
                setNewBest(true);
            }
        }
    }, [state?.alive]); // eslint-disable-line react-hooks/exhaustive-deps -- once per run end

    useEffect(() => {
        if (!running) {
            return;
        }
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'ArrowLeft' || event.key === 'a') {
                event.preventDefault();
                move(-1);
            } else if (event.key === 'ArrowRight' || event.key === 'd') {
                event.preventDefault();
                move(1);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [running, move]);

    // Left half of the road moves left, right half moves right
    const onRoadPointer = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!running) {
            return;
        }
        event.preventDefault();
        const box = event.currentTarget.getBoundingClientRect();
        move(event.clientX < box.left + box.width / 2 ? -1 : 1);
    };

    const cells = [];
    for (let row = 0; row < ROWS; row++) {
        for (let lane = 0; lane < LANES; lane++) {
            const entity = state?.entities.find(e => e.row === row && e.lane === lane);
            const isPlayer = row === PLAYER_ROW && lane === (state?.lane ?? 1);
            let content: React.ReactNode = null;
            if (isPlayer) {
                content = (
                    <i
                        className={`fas ${over ? 'fa-skull' : 'fa-person-running'}`}
                        aria-hidden="true"
                    />
                );
            } else if (entity?.kind === 'caps') {
                content = (
                    <span className="themed-svg icon-m" data-icon="caps" aria-hidden="true" />
                );
            } else if (entity) {
                content = <i className={`fas ${HAZARD_ICONS[entity.kind]}`} aria-hidden="true" />;
            }
            cells.push(
                <span
                    key={`${row}-${lane}`}
                    className={`scav-dash__cell${isPlayer ? ' scav-dash__cell--player' : ''}`}
                >
                    {content}
                </span>,
            );
        }
    }

    return (
        <BasePopup
            title="scavDash"
            onClose={onClose}
            footerChildren={
                !running && (
                    <Button variant="primary" grow onClick={start}>
                        {t(over ? 'holotapeAgain' : 'holotapeStart')}
                    </Button>
                )
            }
        >
            <div className="stack no-gap">
                <span className="h2" role="status">
                    {t('holotapeScore')}: {state?.score ?? 0}
                    {newBest && ` · ${t('holotapeNewBest')}`}
                </span>
                <span className="h5">
                    {t('holotapeBest')}: {best}
                </span>
            </div>
            <div
                className={`scav-dash__road${over ? ' is-over' : ''}`}
                style={{ gridTemplateColumns: `repeat(${LANES}, 1fr)` }}
                onPointerDown={onRoadPointer}
                aria-hidden="true"
            >
                {cells}
            </div>
            <span className="h5">{t('scavDashControls')}</span>
        </BasePopup>
    );
}

export default ScavDashPopup;
