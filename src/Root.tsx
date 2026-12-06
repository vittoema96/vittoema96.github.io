import { ErrorBoundary } from 'react-error-boundary';
import { ErrorFallback } from '@/shared/ui/ErrorBoundary.tsx';
import { CharacterProvider } from '@/app/character/CharacterContext.tsx';
import { TooltipProvider } from '@/shared/ui/TooltipContext.tsx';
import { PopupProvider } from '@/app/shell/PopupContext.tsx';
import BootScreen, { useBootScreen } from '@/app/shell/BootScreen.tsx';
import App from '@/app/shell/App.tsx';
import UpdateRequestToast from '@/app/shell/UpdateRequestToast.tsx';

/**
 * Root component — orchestrates startup sequence:
 * - Boot screen (production only, timed)
 * - Global context providers (Character, Tooltip, Popup)
 * - Error boundary
 */
export function Root() {
    const showBootScreen = useBootScreen();

    return (
        <ErrorBoundary fallbackRender={ErrorFallback}>
            {showBootScreen && <BootScreen />}
            <CharacterProvider>
                <TooltipProvider>
                    <PopupProvider withOutlet>
                        <App />
                    </PopupProvider>
                </TooltipProvider>
            </CharacterProvider>
            <UpdateRequestToast />
        </ErrorBoundary>
    );
}
