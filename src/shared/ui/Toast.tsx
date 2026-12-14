import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SoundManager } from '@/services/SoundManager.ts';
import Button from '@/shared/ui/Button.tsx';
import CloseButton from '@/shared/ui/CloseButton.tsx';
import './Toast.css';

export type ToastVariant = 'info' | 'danger';

export interface ToastAction {
    label: string;
    onClick: () => void;
}

interface ToastProps {
    message: ReactNode;
    variant?: ToastVariant;
    action?: ToastAction;
    onDismiss: () => void;
}

/**
 * The one container every toast renders into, fixed at the bottom-centre of the screen: toasts
 * shown together (the update prompt and a notification) stack instead of covering each other.
 */
function getToastStack(): HTMLElement {
    let stack = document.getElementById('toast-stack');
    if (!stack) {
        stack = document.createElement('div');
        stack.id = 'toast-stack';
        stack.className = 'toast-stack';
        document.body.appendChild(stack);
    }
    return stack;
}

/**
 * Generic dismissable toast notification, in the shared toast stack at the bottom of the screen.
 *
 * Variants:
 * - `info` (default): primary color border + glow (e.g. update available)
 * - `danger`: failure color border (e.g. HP damage warning)
 */
export default function Toast({
    message,
    variant = 'info',
    action,
    onDismiss,
}: Readonly<ToastProps>) {
    const [dismissing, setDismissing] = useState(false);

    // New content (a toast updated in place) cancels a dismissal in progress, so it is not lost.
    const [shownMessage, setShownMessage] = useState(message);
    if (message !== shownMessage) {
        setShownMessage(message);
        setDismissing(false);
    }

    useEffect(() => {
        SoundManager.play(variant === 'danger' ? 'error' : 'toast');
    }, [variant]);

    const handleDismiss = useCallback(() => {
        setDismissing(true);
    }, []);

    if (typeof document === 'undefined') {
        return null;
    }

    return createPortal(
        <div
            className={`toast toast--${variant}${dismissing ? ' toast--dismissing' : ''}`}
            role="alert"
            onAnimationEnd={dismissing ? onDismiss : undefined}
        >
            <div className="toast__message">{message}</div>
            <div className="toast__actions">
                {action && (
                    <Button
                        variant="primary"
                        size="s"
                        className="toast__action"
                        onClick={action.onClick}
                    >
                        {action.label}
                    </Button>
                )}
                <CloseButton onClick={handleDismiss} />
            </div>
        </div>,
        getToastStack(),
    );
}
