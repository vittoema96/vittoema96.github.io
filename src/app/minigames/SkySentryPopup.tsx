import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    AMMO_PER_BATTERY,
    BATTERY_X,
    cloudRadius,
    fireInterceptor,
    GROUND_Y,
    newSentry,
    type SentryState,
    stepSentry,
    TOWN_X,
    WORLD_H,
    WORLD_W,
} from '@/features/minigames/skySentry.ts';
import { getBestScore, recordScore } from '@/features/minigames/scores.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { SoundManager } from '@/services/SoundManager.ts';

const GAME_ID = 'skySentry';
/** Longest step of the simulation, so a hidden tab does not jump ahead. */
const MAX_DT = 0.05;

type Hud = { score: number; wave: number; ammo: number; alive: boolean };
const hudOf = (state: SentryState): Hud => ({
    score: state.score,
    wave: state.wave,
    ammo: state.ammo.reduce((sum, n) => sum + n, 0),
    alive: state.alive,
});

/**
 * The Sky Sentry holotape: score and wave on top, the sky on a canvas (drawn in the theme's
 * color, like a vector screen), Start in the footer. Touching the sky fires an interceptor
 * there. The best score is kept on this device.
 */
function SkySentryPopup({ onClose }: Readonly<{ onClose: () => void }>) {
    const { t } = useTranslation();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const stateRef = useRef<SentryState>(newSentry());
    const [hud, setHud] = useState<Hud | null>(null);
    const [best, setBest] = useState(() => getBestScore(GAME_ID));
    const [newBest, setNewBest] = useState(false);

    const running = !!hud?.alive;
    const over = !!hud && !hud.alive;
    const waveLabel = t('skySentryWave');

    const draw = useCallback(() => {
        const canvas = canvasRef.current;
        if (canvas) {
            drawSky(canvas, stateRef.current, waveLabel);
        }
    }, [waveLabel]);

    // The idle sky before the first run
    useEffect(() => {
        draw();
    }, [draw]);

    // The game loop, while a run is on
    useEffect(() => {
        if (!running) {
            return;
        }
        let frame = 0;
        let last = performance.now();
        let shown = hudOf(stateRef.current);
        const tick = (now: number) => {
            const dt = Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
            last = now;
            stateRef.current = stepSentry(stateRef.current, dt);
            draw();
            const next = hudOf(stateRef.current);
            if (
                next.score !== shown.score ||
                next.wave !== shown.wave ||
                next.ammo !== shown.ammo ||
                next.alive !== shown.alive
            ) {
                shown = next;
                setHud(next);
            }
            if (stateRef.current.alive) {
                frame = requestAnimationFrame(tick);
            }
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [running, draw]);

    // A run that just ended: keep the score if it is the best
    useEffect(() => {
        if (over && hud) {
            SoundManager.play('error');
            if (recordScore(GAME_ID, hud.score)) {
                setBest(hud.score);
                setNewBest(true);
            }
        }
    }, [over]); // eslint-disable-line react-hooks/exhaustive-deps -- once per run end

    const start = () => {
        setNewBest(false);
        stateRef.current = newSentry();
        setHud(hudOf(stateRef.current));
    };

    const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
        event.preventDefault();
        if (!running) {
            return;
        }
        const box = event.currentTarget.getBoundingClientRect();
        stateRef.current = fireInterceptor(stateRef.current, {
            x: ((event.clientX - box.left) / box.width) * WORLD_W,
            y: ((event.clientY - box.top) / box.height) * WORLD_H,
        });
    };

    return (
        <BasePopup
            title="skySentry"
            onClose={onClose}
            footerChildren={
                !running && (
                    <Button variant="primary" grow onClick={start}>
                        {t(over ? 'holotapeAgain' : 'holotapeStart')}
                    </Button>
                )
            }
        >
            <div className="row l-spaceBetween">
                <span className="stack no-gap">
                    <span className="h2" role="status">
                        {t('holotapeScore')}: {hud?.score ?? 0}
                    </span>
                    <span className="h5">
                        {t('holotapeBest')}: {best}
                        {newBest && ` · ${t('holotapeNewBest')}`}
                    </span>
                </span>
                <span className="stack no-gap sky-sentry__stats">
                    <span className="h3">
                        {waveLabel} {hud?.wave ?? 1}
                    </span>
                    <span className="h3" title={t('skySentryAmmo')}>
                        <i className="fas fa-crosshairs" aria-label={t('skySentryAmmo')} />{' '}
                        {hud?.ammo ?? AMMO_PER_BATTERY * BATTERY_X.length}
                    </span>
                </span>
            </div>
            <canvas
                ref={canvasRef}
                className={`sky-sentry__sky${over ? ' is-over' : ''}`}
                onPointerDown={onPointerDown}
                aria-hidden="true"
            />
            <span className="h5">{t('skySentryControls')}</span>
        </BasePopup>
    );
}

/** Draws the sky in the canvas's text color, with a glow, at the canvas's size on screen. */
function drawSky(canvas: HTMLCanvasElement, state: SentryState, waveLabel: string) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        return;
    }
    const box = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
    }
    const style = getComputedStyle(canvas);
    const color = style.color;
    ctx.setTransform(width / WORLD_W, 0, 0, height / WORLD_H, 0, 0);
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 4;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;

    // Ground
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y + 0.5);
    ctx.lineTo(WORLD_W, GROUND_Y + 0.5);
    ctx.stroke();

    // Towns: a small skyline, or low rubble
    TOWN_X.forEach((x, i) => {
        if (state.towns[i]) {
            ctx.globalAlpha = 1;
            [7, 12, 9, 5].forEach((h, j) => ctx.fillRect(x - 9 + j * 5, GROUND_Y - h, 4, h));
        } else {
            ctx.globalAlpha = 0.35;
            ctx.fillRect(x - 9, GROUND_Y - 2, 18, 2);
        }
    });

    // Batteries: a mound with its ammo as dots below the ground
    BATTERY_X.forEach((x, i) => {
        const ammo = state.ammo[i] ?? 0;
        ctx.globalAlpha = ammo > 0 ? 1 : 0.35;
        ctx.beginPath();
        ctx.moveTo(x - 12, GROUND_Y);
        ctx.lineTo(x - 5, GROUND_Y - 10);
        ctx.lineTo(x + 5, GROUND_Y - 10);
        ctx.lineTo(x + 12, GROUND_Y);
        ctx.stroke();
        for (let n = 0; n < ammo; n++) {
            ctx.fillRect(x - 9 + (n % 5) * 4, GROUND_Y + 5 + Math.floor(n / 5) * 4, 2, 2);
        }
    });
    ctx.globalAlpha = 1;

    // Warheads: a faint trail and a bright head
    for (const warhead of state.warheads) {
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.moveTo(warhead.from.x, warhead.from.y);
        ctx.lineTo(warhead.pos.x, warhead.pos.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillRect(warhead.pos.x - 1.5, warhead.pos.y - 1.5, 3, 3);
    }

    // Interceptors: their line, and an X where they will burst
    for (const shot of state.interceptors) {
        ctx.beginPath();
        ctx.moveTo(shot.from.x, shot.from.y);
        ctx.lineTo(shot.pos.x, shot.pos.y);
        ctx.moveTo(shot.target.x - 3, shot.target.y - 3);
        ctx.lineTo(shot.target.x + 3, shot.target.y + 3);
        ctx.moveTo(shot.target.x + 3, shot.target.y - 3);
        ctx.lineTo(shot.target.x - 3, shot.target.y + 3);
        ctx.stroke();
    }

    // Clouds
    for (const cloud of state.clouds) {
        ctx.beginPath();
        ctx.arc(cloud.pos.x, cloud.pos.y, cloudRadius(cloud.age), 0, Math.PI * 2);
        ctx.globalAlpha = 0.3;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
    }

    // Between waves: the number of the next one
    if (state.alive && state.interlude > 0) {
        ctx.shadowBlur = 8;
        ctx.font = `bold 22px ${style.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(`${waveLabel.toUpperCase()} ${state.wave}`, WORLD_W / 2, WORLD_H / 2);
    }
}

export default SkySentryPopup;
