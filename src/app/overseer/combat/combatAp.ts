import { useOpenGm, useOverseerStore } from '@/app/overseer/useOverseerStore.ts';

/** The Overseer's AP pool, as NPC rolls spend it (never below 0). */
export function useOverseerAp() {
    const available = useOpenGm().overseerAP;
    const adjust = useOverseerStore(state => state.adjustOverseerAP);
    return {
        available,
        spend: (ap: number) => {
            if (ap > 0) {
                adjust(-ap);
            }
        },
    };
}
