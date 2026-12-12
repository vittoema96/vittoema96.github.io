import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import CloseButton from '@/shared/ui/CloseButton.tsx';

interface PopupHeaderProps {
    /** Translation key or already translated text */
    title: string;
    onClose: () => void;
}

/** Title sizes, largest first: a title that would wrap tries the next one (see BasePopup.css). */
const TITLE_FITS = ['', 'xl', 'l', 'm'] as const;

/**
 * Shrinks the title one step at a time while it takes more than one line; at the smallest size
 * it wraps. Runs again when the header changes width.
 */
function useOneLineTitle(text: string) {
    const ref = useRef<HTMLHeadingElement>(null);
    useLayoutEffect(() => {
        const title = ref.current;
        if (!title) {
            return;
        }
        const fit = () => {
            for (const size of TITLE_FITS) {
                if (size) {
                    title.dataset['fit'] = size;
                } else {
                    delete title.dataset['fit'];
                }
                const lineHeight = Number.parseFloat(getComputedStyle(title).lineHeight);
                if (!(title.offsetHeight > lineHeight * 1.5)) {
                    return;
                }
            }
        };
        fit();
        const observer =
            typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => fit());
        if (title.parentElement) {
            observer?.observe(title.parentElement);
        }
        return () => observer?.disconnect();
    }, [text]);
    return ref;
}

/** Centered popup title, on one line where a smaller size allows, with the close button on the right. */
function PopupHeader({ title, onClose }: Readonly<PopupHeaderProps>) {
    const { t } = useTranslation();
    const text = t(title);
    const titleRef = useOneLineTitle(text);
    return (
        <div className="popup__header">
            <h2 ref={titleRef} className="popup__title">
                {text}
            </h2>
            <CloseButton onClick={onClose} className="popup__close" />
        </div>
    );
}

export default PopupHeader;
