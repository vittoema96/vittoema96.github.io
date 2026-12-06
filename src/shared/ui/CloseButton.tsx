import { useTranslation } from 'react-i18next';
import IconButton from '@/shared/ui/IconButton.tsx';

/** The one close (×) button used by popups, overlays and toasts. */
function CloseButton({
    onClick,
    className,
}: Readonly<{ onClick: () => void; className?: string | undefined }>) {
    const { t } = useTranslation();
    return (
        <IconButton
            variant="ghost"
            icon="fas fa-xmark fa-lg"
            label={t('close')}
            onClick={onClick}
            className={className}
        />
    );
}

export default CloseButton;
