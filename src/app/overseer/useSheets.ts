import { useEffect, useState } from 'react';
import { deriveGroupSecret } from '@/features/party/groupSync.ts';
import { subscribeSheets, type SheetEvent } from '@/features/party/groupRelay.ts';
import { decodeSheet, deriveSheetKey, type SheetSnapshot } from '@/features/party/sheetSnapshot.ts';
import {
    loadSheetCache,
    saveSheetCache,
    type CachedSheet,
} from '@/features/overseer/overseerStorage.ts';

export type PartySheets = {
    /** The newest readable sheet of each member, by member id. */
    sheets: Map<string, SheetSnapshot>;
    /** Members who published a sheet this app cannot read (and no readable one). */
    unreadable: Set<string>;
};

/**
 * The newest sheet each member of the party published. Starts from the copies cached on this
 * device, then follows the relays.
 */
export function useSheets(code: string | null): PartySheets {
    const [sheets, setSheets] = useState<Map<string, SheetSnapshot>>(() => new Map());
    const [unreadable, setUnreadable] = useState<Set<string>>(() => new Set());

    useEffect(() => {
        setSheets(new Map());
        setUnreadable(new Set());
        if (!code) {
            return;
        }
        let cancelled = false;
        let closeSubscription: (() => void) | null = null;
        const cache: Record<string, CachedSheet> = { ...loadSheetCache(code) };

        void (async () => {
            const [secret, key] = await Promise.all([
                deriveGroupSecret(code),
                deriveSheetKey(code),
            ]);
            if (cancelled) {
                return;
            }

            const accept = async ({ memberId, content, createdAt }: SheetEvent, fresh: boolean) => {
                const known = cache[memberId];
                if (fresh && known && known.createdAt >= createdAt && known.content !== content) {
                    return; // an older version than the one already read
                }
                const sheet = await decodeSheet(content, key);
                if (cancelled) {
                    return;
                }
                if (!sheet) {
                    console.warn('Unreadable party sheet from member', memberId);
                    setUnreadable(prev => new Set(prev).add(memberId));
                    return;
                }
                if (fresh) {
                    cache[memberId] = { content, createdAt };
                    saveSheetCache(code, cache);
                }
                setUnreadable(prev => {
                    if (!prev.has(memberId)) {
                        return prev;
                    }
                    const next = new Set(prev);
                    next.delete(memberId);
                    return next;
                });
                setSheets(prev => {
                    const current = prev.get(memberId);
                    if (current && current.updatedAt >= sheet.updatedAt) {
                        return prev;
                    }
                    return new Map(prev).set(memberId, sheet);
                });
            };

            for (const [memberId, cached] of Object.entries(cache)) {
                void accept({ memberId, ...cached }, false);
            }
            closeSubscription = subscribeSheets(secret, event => void accept(event, true));
        })();

        return () => {
            cancelled = true;
            closeSubscription?.();
        };
    }, [code]);

    return { sheets, unreadable };
}
