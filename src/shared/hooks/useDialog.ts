import React, { useEffect, useRef } from 'react';
import { SoundManager, type SoundName } from '@/services/SoundManager.ts';

/**
 * Custom hook for managing HTML dialog elements
 * Handles opening/closing and backdrop clicks
 */
export const useDialog = (
    dialogRef: React.RefObject<HTMLDialogElement | null>,
    onClose: () => void,
    beforeClose?: () => boolean,
) => {
    const beforeCloseRef = useRef(beforeClose);
    useEffect(() => {
        beforeCloseRef.current = beforeClose;
    }, [beforeClose]);

    // Dialog management - open dialog on mount
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) {
            return;
        }

        if (!dialog.open) {
            dialog.showModal();
            SoundManager.play('popupOpen');
        }
    }, [dialogRef]);

    // Close dialog with animation; `sound` lets a confirm play its own sound instead
    const closeWithAnimation = (
        callback: () => void = () => {},
        sound: SoundName = 'popupClose',
    ) => {
        const dialog = dialogRef.current;
        if (dialog?.open && !dialog.classList.contains('dialog-closing')) {
            SoundManager.play(sound);
            dialog.classList.add('dialog-closing');
            dialog.addEventListener(
                'animationend',
                () => {
                    dialog.classList.remove('dialog-closing');
                    if (!dialog.open || beforeCloseRef.current?.() === false) {
                        return;
                    }
                    dialog.close();
                    callback();
                    onClose();
                },
                { once: true },
            );
        }
    };

    // Handle backdrop click (close when clicking outside dialog content)
    const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
        const dialog = dialogRef.current;
        if (dialog && e.target === dialog) {
            closeWithAnimation();
        }
    };

    return { closeWithAnimation, handleBackdropClick };
};
