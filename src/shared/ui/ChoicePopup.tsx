import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { useTranslation } from 'react-i18next';

interface ChoicePopupProps<T> {
    onClose: () => void;
    content: string;
    confirm: T[];
    onConfirm: (t: T) => void;
}

function ChoicePopup<T extends string>({
    onClose,
    content,
    onConfirm,
    confirm,
}: Readonly<ChoicePopupProps<T>>) {
    const { t } = useTranslation();

    return (
        <BasePopup
            title={'choose'}
            footerChildren={confirm.map(label => (
                <Button
                    key={label}
                    variant="primary"
                    grow
                    onClick={() => {
                        onConfirm(label);
                        onClose();
                    }}
                >
                    {t(String(label))}
                </Button>
            ))}
            onClose={onClose}
        >
            <p className="text-pre-line">{content}</p>
        </BasePopup>
    );
}

export default ChoicePopup;
