// Best scores of the arcade minigames, kept on this device (not in the save), per game.

export const MINIGAME_SCORES_KEY = 'PB3K_minigame_scores';

function readScores(): Record<string, number> {
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(MINIGAME_SCORES_KEY) ?? '{}');
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return {};
        }
        return Object.fromEntries(
            Object.entries(parsed).filter(
                (entry): entry is [string, number] =>
                    typeof entry[1] === 'number' && Number.isFinite(entry[1]),
            ),
        );
    } catch {
        return {};
    }
}

export function getBestScore(gameId: string): number {
    return readScores()[gameId] ?? 0;
}

/** Saves `score` if it beats the best one; returns whether it did. */
export function recordScore(gameId: string, score: number): boolean {
    const scores = readScores();
    if (score <= (scores[gameId] ?? 0)) {
        return false;
    }
    scores[gameId] = score;
    try {
        localStorage.setItem(MINIGAME_SCORES_KEY, JSON.stringify(scores));
    } catch {
        // Storage full or unavailable: the score is just not kept
    }
    return true;
}
