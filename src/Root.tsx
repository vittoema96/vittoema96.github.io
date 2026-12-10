import { ErrorBoundary } from 'react-error-boundary';
import { ErrorFallback } from '@/shared/ui/ErrorBoundary.tsx';
import { CharacterProvider } from '@/app/character/CharacterContext.tsx';
import { TooltipProvider } from '@/shared/ui/TooltipContext.tsx';
import { PopupProvider } from '@/app/shell/PopupContext.tsx';
import BootScreen, { useBootScreen } from '@/app/shell/BootScreen.tsx';
import App from '@/app/shell/App.tsx';
import OverseerApp from '@/app/overseer/OverseerApp.tsx';
import { useOverseerStore } from '@/app/overseer/useOverseerStore.ts';
import UpdateRequestToast from '@/app/shell/UpdateRequestToast.tsx';

/**
 * Root component — orchestrates startup sequence:
 * - Boot screen (production only, timed)
 * - Global context providers (Character, Tooltip, Popup)
 * - The character app, or the Overseer (GM) console when a GM slot is open
 * - Error boundary
 */
export function Root() {
    const showBootScreen = useBootScreen();
    const openGm = useOverseerStore(state => state.activeGm);

    return (
        <ErrorBoundary fallbackRender={ErrorFallback}>
            {showBootScreen && <BootScreen />}
            <CharacterProvider>
                <TooltipProvider>
                    <PopupProvider withOutlet>
                        {/* Keyed by slot: another GM slot starts from a fresh console */}
                        {openGm === null ? <App /> : <OverseerApp key={openGm} />}
                    </PopupProvider>
                </TooltipProvider>
            </CharacterProvider>
            <UpdateRequestToast />
        </ErrorBoundary>
    );
}
