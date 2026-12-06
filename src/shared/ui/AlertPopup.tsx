import BasePopup from '@/shared/ui/BasePopup.tsx';

interface AlertPopupProps {
    onClose: () => void;
    content: string;
    onConfirm: () => void;
    showConfirm: boolean;
    danger?: boolean;
}

function AlertPopup({
    onClose,
    content,
    onConfirm,
    showConfirm = false,
    danger = false,
}: Readonly<AlertPopupProps>) {
    return (
        <BasePopup
            title={showConfirm ? 'confirm' : 'warning'}
            onConfirm={showConfirm ? onConfirm : undefined}
            confirmVariant={danger ? 'danger' : 'primary'}
            confirmLabel={danger ? 'delete' : 'confirm'}
            onClose={onClose}
        >
            <p className="text-pre-line">{content}</p>
        </BasePopup>
    );
}

export default AlertPopup;
