import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PerkSelectionPopup, TraitSelectionPopup } from '@/app/feats/FeatSelectionPopup.tsx';
import AddRowButton from '@/shared/ui/AddRowButton.tsx';

interface TraitPerkSelectorProps {
    type: 'trait' | 'perk';
    onSelect: (id: string) => void;
}

/**
 * Selector component for choosing a trait or perk
 * Shows as a "+ Add Trait/Perk" button that opens a popup when clicked
 */
function TraitPerkSelector({ type, onSelect }: Readonly<TraitPerkSelectorProps>) {
    const { t } = useTranslation();
    const [isPopupOpen, setIsPopupOpen] = useState(false);

    const handleButtonClick = () => {
        setIsPopupOpen(true);
    };

    const handleSelect = (id: string) => {
        onSelect(id);
        setIsPopupOpen(false);
    };

    const FeatSelectionPopup = type === 'perk' ? PerkSelectionPopup : TraitSelectionPopup;

    return (
        <>
            <AddRowButton
                label={type === 'trait' ? t('addTrait') : t('addPerk')}
                onClick={handleButtonClick}
            />

            {isPopupOpen && (
                <FeatSelectionPopup
                    prev={undefined}
                    onSelect={handleSelect}
                    onClose={() => setIsPopupOpen(false)}
                />
            )}
        </>
    );
}

export default TraitPerkSelector;
