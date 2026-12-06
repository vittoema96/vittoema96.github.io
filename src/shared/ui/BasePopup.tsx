import { useTranslation } from 'react-i18next';
import PopupHeader from '@/shared/ui/PopupHeader.tsx';
import React, { useRef } from 'react';
import { useDialog } from '@/shared/hooks/useDialog.ts';
import DialogPortal from '@/shared/ui/DialogPortal.tsx';
import Button from '@/shared/ui/Button.tsx';
import './BasePopup.css';

interface BasePopupProps {
    /** Translation key or already translated text */
    title: string;
    confirmLabel?: string | undefined;
    onConfirm?: (() => void) | undefined;
    confirmDisabled?: boolean | undefined;
    /** danger for destructive confirmations (delete) */
    confirmVariant?: 'primary' | 'danger' | undefined;
    onClose: () => void;
    beforeClose?: (() => boolean) | undefined;
    children: React.ReactNode;
    /** Extra actions, placed between confirm and close */
    footerChildren?: React.ReactNode | undefined;
    /** wide: popups with an item card or many columns (desktop only; phones use the full width) */
    size?: 'default' | 'wide' | undefined;
}

/**
 * The popup frame: centered title and close button, a body that scrolls when it is taller
 * than the screen, then the footer (confirm, extra actions, close).
 */
function BasePopup({
    title,
    confirmLabel = 'confirm',
    onConfirm,
    confirmDisabled = false,
    confirmVariant = 'primary',
    onClose,
    beforeClose,
    children,
    footerChildren,
    size = 'default',
}: Readonly<BasePopupProps>) {
    const { t } = useTranslation();

    const dialogRef = useRef<HTMLDialogElement>(null);
    const { closeWithAnimation } = useDialog(dialogRef, onClose, beforeClose);

    return (
        <DialogPortal>
            <dialog
                ref={dialogRef}
                className={size === 'wide' ? 'popup--wide' : undefined}
                onCancel={event => {
                    event.preventDefault();
                    closeWithAnimation();
                }}
            >
                <PopupHeader title={title} onClose={() => closeWithAnimation()} />
                <hr />
                <div className="popup__body">{children}</div>
                <hr />
                <footer>
                    {onConfirm && (
                        <Button
                            variant={confirmVariant}
                            grow
                            onClick={() => closeWithAnimation(onConfirm, 'confirm')}
                            disabled={confirmDisabled}
                        >
                            {t(confirmLabel)}
                        </Button>
                    )}

                    {footerChildren}

                    <Button variant="cancel" grow onClick={() => closeWithAnimation()}>
                        {t('close')}
                    </Button>
                </footer>
            </dialog>
        </DialogPortal>
    );
}

export default BasePopup;
