import { useEffect, useState } from 'react';
import { getBestScore, recordScore } from '@/features/minigames/scores.ts';
import { SoundManager } from '@/services/SoundManager.ts';

/**
 * Best score of an arcade holotape. When a run ends (`over` turns true) it plays the game-over
 * sound and keeps `score` if it beats the best one; `reset` clears the "new best" mark for a new run.
 */
export function useBestScore(gameId: string, over: boolean, score: number) {
    const [best, setBest] = useState(() => getBestScore(gameId));
    const [newBest, setNewBest] = useState(false);

    useEffect(() => {
        if (!over) {
            return;
        }
        SoundManager.play('error');
        if (recordScore(gameId, score)) {
            setBest(score);
            setNewBest(true);
        }
    }, [over]); // eslint-disable-line react-hooks/exhaustive-deps -- once per run end

    return { best, newBest, reset: () => setNewBest(false) };
}
