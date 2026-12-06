import { useTranslation } from 'react-i18next';
import CloseButton from '@/shared/ui/CloseButton.tsx';

interface PopupHeaderProps {
    /** Translation key or already translated text */
    title: string;
    onClose: () => void;
}

/** Centered popup title at a fixed size, with the close button on the right. */
function PopupHeader({ title, onClose }: Readonly<PopupHeaderProps>) {
    const { t } = useTranslation();
    return (
        <div className="popup__header">
            <h2 className="popup__title">{t(title)}</h2>
            <CloseButton onClick={onClose} className="popup__close" />
        </div>
    );
}

export default PopupHeader;
