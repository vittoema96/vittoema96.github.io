// Corrected time for the party sync.
//
// Group data is ordered by time across devices (the latest PA value wins, heartbeats say who is
// online, relays refuse events dated too far in the future). A phone whose clock is wrong would
// win or lose every time, so every party timestamp uses now(): the device clock plus an offset
// measured against the `Date` header of a response from the app's own server.

/** Offsets smaller than this are rounding noise (the header has one-second precision). */
const MIN_OFFSET_MS = 2000;
const SYNC_TIMEOUT_MS = 3000;

let offsetMs = 0;
let syncing: Promise<void> | null = null;

/** Current time in ms, corrected by the measured clock offset. */
export function now(): number {
    return Date.now() + offsetMs;
}

/** Measured offset (ms) between real time and the device clock. 0 until measured. */
export function clockOffsetMs(): number {
    return offsetMs;
}

/**
 * Offset from a server `Date` header: the server time is taken at the middle of the request.
 * Returns null when the header is missing or unreadable, 0 for differences within rounding.
 */
export function offsetFromDateHeader(
    dateHeader: string | null,
    sentAtMs: number,
    receivedAtMs: number,
): number | null {
    const serverMs = dateHeader ? Date.parse(dateHeader) : Number.NaN;
    if (!Number.isFinite(serverMs)) {
        return null;
    }
    // The header is truncated to the second: +500 ms is its expected middle.
    const offset = serverMs + 500 - (sentAtMs + receivedAtMs) / 2;
    return Math.abs(offset) < MIN_OFFSET_MS ? 0 : Math.round(offset);
}

/**
 * Measures the clock offset once (again after `force`). Never rejects: without a network the
 * device clock is used as it is. Resolves within a few seconds at most.
 */
export function syncClock(force = false): Promise<void> {
    if (syncing && !force) {
        return syncing;
    }
    syncing = (async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);
        try {
            const sentAt = Date.now();
            // HEAD skips the service worker cache, so the header comes from the server now.
            const response = await fetch(`${location.origin}${location.pathname}`, {
                method: 'HEAD',
                cache: 'no-store',
                signal: controller.signal,
            });
            const offset = offsetFromDateHeader(response.headers.get('date'), sentAt, Date.now());
            if (offset !== null) {
                offsetMs = offset;
            }
        } catch {
            // Offline or blocked: keep the last offset.
        } finally {
            clearTimeout(timer);
        }
    })();
    return syncing;
}
