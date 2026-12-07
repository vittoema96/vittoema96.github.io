import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

import AlertPopup from '@/shared/ui/AlertPopup.tsx';
import D20Popup, { D20PopupProps } from '@/app/dice/D20Popup.tsx';
import D6Popup, { D6PopupProps } from '@/app/dice/D6Popup.tsx';
import Nd6Popup, { Nd6PopupProps } from '@/app/dice/Nd6Popup.tsx';
import Nd20Popup, { Nd20PopupProps } from '@/app/dice/Nd20Popup.tsx';
import AddItemPopup, {
    AddItemPopupProps,
    EditCustomItemPopup,
    EditCustomItemPopupProps,
} from '@/app/inventory/AddItemPopup.tsx';
import TradeItemPopup, { TradeItemPopupProps } from '@/app/inventory/TradeItemPopup.tsx';
import ModifyItemPopup, { ModifyItemPopupProps } from '@/app/inventory/ModifyItemPopup.tsx';
import DeleteItemPopup, { DeleteItemPopupProps } from '@/app/inventory/DeleteItemPopup.tsx';
import Toast, { type ToastVariant } from '@/shared/ui/Toast.tsx';
import ChoicePopup from '@/shared/ui/ChoicePopup.tsx';

export type { RollerType } from '@/features/character/model/types.ts';

interface ActivePopup {
    id: string;
    Component: React.ComponentType<any>;
    props: any;
}

export interface ToastOptions {
    id?: string;
    onDismiss?: () => void;
}

interface ToastState extends ToastOptions {
    message: React.ReactNode;
    variant: ToastVariant;
    /** New for every toast, kept when a toast with the same id updates it: remounts Toast. */
    key: number;
}

// Utility to avoid writing Omit<T, 'onClose'> every time
// Distributive, so union props (TradeItemPopupProps) keep their variants
type OmitOnClose<T> = T extends unknown ? Omit<T, 'onClose'> : never;

export interface PopupContextValue {
    open: <T extends object>(
        Component: React.ComponentType<T & { onClose: () => void }>,
        props: T,
    ) => void;
    close: (identifier?: string | React.ComponentType<any>) => void;

    showAlert: (content: string) => void;
    /**
     * Shows a toast, replacing the current one. A toast with an `id` can be shown again with the
     * same id to update its content; its `onDismiss` runs when it is closed or replaced by
     * another toast.
     */
    showToast: (content: React.ReactNode, variant?: ToastVariant, options?: ToastOptions) => void;
    /** danger: the confirm button looks destructive (deletes) */
    showConfirm: (content: string, onConfirm: () => void, options?: { danger?: boolean }) => void;
    showChoice: <S extends string>(
        content: string,
        choices: S[],
        onConfirm: (s: S) => void,
    ) => void;
    showD20Popup: (props: OmitOnClose<D20PopupProps>) => void;
    showD6Popup: (props: OmitOnClose<D6PopupProps>) => void;
    showNd20Popup: (props: OmitOnClose<Nd20PopupProps>) => void;
    showNd6Popup: (props: OmitOnClose<Nd6PopupProps>) => void;
    showAddItemPopup: (props: OmitOnClose<AddItemPopupProps>) => void;
    showTradeItemPopup: (props: OmitOnClose<TradeItemPopupProps>) => void;
    showModifyItemPopup: (props: OmitOnClose<ModifyItemPopupProps>) => void;
    showDeleteItemPopup: (props: OmitOnClose<DeleteItemPopupProps>) => void;
    showCustomItemPopup: (props: OmitOnClose<EditCustomItemPopupProps>) => void;
}

const PopupContext = createContext<PopupContextValue | undefined>(undefined);

export const usePopup = () => {
    const context = useContext(PopupContext);
    if (!context) {
        throw new Error('usePopup must be used within a PopupProvider');
    }
    return context;
};

// The open popups and the toast, for PopupOutlet.
const PopupOutletContext = createContext<React.ReactNode>(null);

/**
 * Renders the open popups and the toast where it is placed, so they can read the contexts
 * around it (the party, for the group AP). Used with `<PopupProvider withOutlet>`.
 */
export function PopupOutlet() {
    return <>{useContext(PopupOutletContext)}</>;
}

/**
 * Popups that change the character (confirms, choices, dice, item editing): never opened in a
 * read-only view.
 */
const EDITING_POPUPS = new Set<React.ComponentType<any>>([
    ChoicePopup,
    D20Popup,
    D6Popup,
    Nd20Popup,
    Nd6Popup,
    AddItemPopup,
    EditCustomItemPopup,
    TradeItemPopup,
    ModifyItemPopup,
    DeleteItemPopup,
]);

/**
 * Opens popups and toasts. They render right after `children`, unless `withOutlet` is set:
 * then they render where a `PopupOutlet` is placed inside `children`. With `readOnly` (the
 * Overseer's view of a player's sheet) popups that would change something are not opened.
 */
export function PopupProvider({
    children,
    withOutlet = false,
    readOnly = false,
}: Readonly<React.PropsWithChildren<{ withOutlet?: boolean; readOnly?: boolean }>>) {
    const [stack, setStack] = useState<ActivePopup[]>([]);
    const [toastState, setToastState] = useState<ToastState | null>(null);
    const toastRef = useRef<ToastState | null>(null);
    const toastCount = useRef(0);

    const showToast: PopupContextValue['showToast'] = useCallback(
        (content, variant: ToastVariant = 'danger', options: ToastOptions = {}) => {
            const previous = toastRef.current;
            const isUpdate = previous !== null && !!options.id && previous.id === options.id;
            if (previous && !isUpdate) {
                previous.onDismiss?.(); // replaced by another toast
            }
            const key = isUpdate && previous ? previous.key : ++toastCount.current;
            const next = { message: content, variant, ...options, key };
            toastRef.current = next;
            setToastState(next);
        },
        [],
    );

    const dismissToast = useCallback(() => {
        toastRef.current?.onDismiss?.();
        toastRef.current = null;
        setToastState(null);
    }, []);

    const close = useCallback((identifier?: string | React.ComponentType<any>) => {
        setStack(prev => {
            if (identifier) {
                if (typeof identifier === 'string') {
                    return prev.filter(p => p.id !== identifier);
                }
                const index = prev.findLastIndex(p => p.Component === identifier);
                if (index === -1) {
                    return prev;
                }
                return [...prev.slice(0, index), ...prev.slice(index + 1)];
            }
            return prev.slice(0, -1); // Close last opened popup
        });
    }, []);

    const open: PopupContextValue['open'] = useCallback(
        (Component, props) => {
            const isConfirm =
                (Component as React.ComponentType<any>) === AlertPopup &&
                (props as { showConfirm?: boolean }).showConfirm;
            if (readOnly && (isConfirm || EDITING_POPUPS.has(Component))) {
                return;
            }
            const id = crypto.randomUUID();
            setStack(prev => [...prev, { id, Component, props }]);
        },
        [readOnly],
    );

    // --- Specific implementations of 'open'

    const showAlert: PopupContextValue['showAlert'] = useCallback(
        content =>
            open(AlertPopup, {
                content,
                showConfirm: false,
                onConfirm: () => {},
            }),
        [open],
    );

    const showConfirm: PopupContextValue['showConfirm'] = useCallback(
        (content, onConfirm, options) =>
            open(AlertPopup, {
                content,
                showConfirm: true,
                onConfirm,
                danger: options?.danger ?? false,
            }),
        [open],
    );

    const showChoice: PopupContextValue['showChoice'] = useCallback(
        (content, choices, onConfirm) =>
            open(ChoicePopup, {
                content,
                confirm: choices,
                onConfirm,
            }),
        [open],
    );

    const showD20Popup: PopupContextValue['showD20Popup'] = useCallback(
        props => open(D20Popup, props),
        [open],
    );

    const showD6Popup: PopupContextValue['showD6Popup'] = useCallback(
        props => open(D6Popup, props),
        [open],
    );

    const showNd20Popup: PopupContextValue['showNd20Popup'] = useCallback(
        props => open(Nd20Popup, props),
        [open],
    );

    const showNd6Popup: PopupContextValue['showNd6Popup'] = useCallback(
        props => open(Nd6Popup, props),
        [open],
    );

    const showAddItemPopup: PopupContextValue['showAddItemPopup'] = useCallback(
        props => open(AddItemPopup, props),
        [open],
    );

    const showTradeItemPopup: PopupContextValue['showTradeItemPopup'] = useCallback(
        props => open(TradeItemPopup, props),
        [open],
    );

    const showModifyItemPopup: PopupContextValue['showModifyItemPopup'] = useCallback(
        props => open(ModifyItemPopup, props),
        [open],
    );

    const showDeleteItemPopup: PopupContextValue['showDeleteItemPopup'] = useCallback(
        props => open(DeleteItemPopup, props),
        [open],
    );

    const showCustomItemPopup: PopupContextValue['showCustomItemPopup'] = useCallback(
        props => open(EditCustomItemPopup, props),
        [open],
    );

    const contextValue = useMemo(
        () => ({
            open,
            close,
            showAlert,
            showToast,
            showConfirm,
            showChoice,
            showD20Popup,
            showD6Popup,
            showNd20Popup,
            showNd6Popup,
            showAddItemPopup,
            showTradeItemPopup,
            showModifyItemPopup,
            showDeleteItemPopup,
            showCustomItemPopup,
        }),
        [
            open,
            close,
            showAlert,
            showToast,
            showConfirm,
            showChoice,
            showD20Popup,
            showD6Popup,
            showNd20Popup,
            showNd6Popup,
            showAddItemPopup,
            showTradeItemPopup,
            showModifyItemPopup,
            showDeleteItemPopup,
            showCustomItemPopup,
        ],
    );

    const outlet = (
        <>
            {toastState && (
                <Toast
                    key={toastState.key}
                    message={toastState.message}
                    variant={toastState.variant}
                    onDismiss={dismissToast}
                />
            )}

            {stack.map(popup => (
                <popup.Component key={popup.id} {...popup.props} onClose={() => close(popup.id)} />
            ))}
        </>
    );

    return (
        <PopupContext.Provider value={contextValue as any}>
            <PopupOutletContext.Provider value={withOutlet ? outlet : null}>
                {children}
            </PopupOutletContext.Provider>
            {!withOutlet && outlet}
        </PopupContext.Provider>
    );
}
