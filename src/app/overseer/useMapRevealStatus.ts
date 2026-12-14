import { useEffect, useState } from 'react';
import { subscribeMapRevealStatus } from '@/features/party/groupRelay.ts';
import { deriveGroupSecret } from '@/features/party/groupSync.ts';
import { trackReveal, type TrackedReveal } from '@/features/party/mapReveal.ts';

/** Every map reveal of the party and whether it was claimed, by reveal id (Overseer). */
export function useMapRevealStatus(code: string | null): ReadonlyMap<string, TrackedReveal> {
    const [tracked, setTracked] = useState<ReadonlyMap<string, TrackedReveal>>(() => new Map());

    useEffect(() => {
        setTracked(new Map());
        if (!code) {
            return;
        }
        let cancelled = false;
        let closeSubscription: (() => void) | null = null;
        void (async () => {
            const secret = await deriveGroupSecret(code);
            if (cancelled) {
                return;
            }
            closeSubscription = subscribeMapRevealStatus(secret, (status, createdAt) =>
                setTracked(prev => trackReveal(prev, status, createdAt * 1000)),
            );
        })();
        return () => {
            cancelled = true;
            closeSubscription?.();
        };
    }, [code]);

    return tracked;
}
