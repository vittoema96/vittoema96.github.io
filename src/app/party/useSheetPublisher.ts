import { useCallback, useEffect, useRef } from 'react';
import type { RawCharacter } from '@/features/character/model/types.ts';
import { deriveGroupSecret } from '@/features/party/groupSync.ts';
import { publishSheet } from '@/features/party/groupRelay.ts';
import { now as clockNow } from '@/features/party/clock.ts';
import {
    deriveSheetKey,
    encodeSheet,
    MAX_SHEET_CONTENT_LENGTH,
} from '@/features/party/sheetSnapshot.ts';

/** Changes are published after this long without further changes. */
const SHEET_DEBOUNCE_MS = 5000;
/** A publish no relay accepted is tried again after this long. */
const SHEET_RETRY_MS = 30_000;

/** One character's sheet, for one group. */
export type SheetTarget = { code: string; memberId: string; save: RawCharacter };

/** Last sheet sent per group member: a retry never overwrites a newer one. */
const lastSent = new Map<string, SheetTarget>();

/** Publishes a character's sheet now; retries once later if no relay accepted it. */
export async function sendSheet(target: SheetTarget): Promise<void> {
    const key = `${target.code}:${target.memberId}`;
    lastSent.set(key, target);
    const [secret, sheetKey] = await Promise.all([
        deriveGroupSecret(target.code),
        deriveSheetKey(target.code),
    ]);
    const content = await encodeSheet(target.save, sheetKey, clockNow());
    if (content.length > MAX_SHEET_CONTENT_LENGTH) {
        console.warn('Sheet too large to share with the party:', content.length);
        return;
    }
    const accepted = await publishSheet(secret, target.memberId, content);
    if (accepted < 1) {
        setTimeout(() => {
            if (lastSent.get(key) === target) {
                void sendSheet(target);
            }
        }, SHEET_RETRY_MS);
    }
}

/**
 * Publishes the active character's sheet to its group, so the Overseer can read it even while
 * this app is closed: right away when it joins (or the app opens, or another character becomes
 * active), then after changes, debounced. A change still waiting is sent at once when the
 * character is switched or the app goes to the background, never dropped.
 */
export function useSheetPublisher(
    code: string | null,
    memberId: string | undefined,
    rawCharacter: RawCharacter,
) {
    const pendingRef = useRef<SheetTarget | null>(null);
    const currentRef = useRef<SheetTarget | null>(null);
    const keyRef = useRef<string | null>(null);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const flush = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        const target = pendingRef.current;
        pendingRef.current = null;
        if (target) {
            void sendSheet(target);
        }
    }, []);

    useEffect(() => {
        const target = code && memberId ? { code, memberId, save: rawCharacter } : null;
        currentRef.current = target;
        const key = target ? `${target.code}:${target.memberId}` : null;
        const switched = key !== keyRef.current;
        keyRef.current = key;
        if (switched) {
            flush(); // the previous character's last change goes out now
        }
        if (!target) {
            return;
        }
        pendingRef.current = target;
        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(flush, switched ? 0 : SHEET_DEBOUNCE_MS);
    }, [code, memberId, rawCharacter, flush]);

    useEffect(() => {
        const onVisibility = () => {
            if (document.visibilityState === 'visible' && currentRef.current) {
                pendingRef.current = currentRef.current; // back in the foreground: refresh
            }
            flush();
        };
        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('pagehide', flush);
        return () => {
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('pagehide', flush);
            flush();
        };
    }, [flush]);
}
