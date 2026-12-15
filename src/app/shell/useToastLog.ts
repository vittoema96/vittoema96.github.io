import { useCallback, useRef, type ReactElement } from 'react';
import { usePopup } from '@/app/shell/PopupContext.tsx';

/**
 * A toast that lists entries as they come: each `append` adds to the list and shows the toast
 * again. Closing the toast, or another toast replacing it, starts a new list. `render` should be
 * stable (module level or memoized).
 */
export function useToastLog<T>(id: string, render: (entries: readonly T[]) => ReactElement) {
    const { showToast } = usePopup();
    const entriesRef = useRef<T[]>([]);
    return useCallback(
        (...entries: T[]) => {
            entriesRef.current = [...entriesRef.current, ...entries];
            showToast(render(entriesRef.current), 'info', {
                id,
                onDismiss: () => {
                    entriesRef.current = [];
                },
            });
        },
        [id, render, showToast],
    );
}
