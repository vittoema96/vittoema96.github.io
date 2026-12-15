import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { GenericPopupProps } from '@/shared/ui/types.ts';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { useItemManagement } from '@/app/inventory/useItemManagement.ts';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { getDisplayName } from '@/features/item/display.ts';

export interface DeleteItemPopupProps extends GenericPopupProps {
    characterItem: CharacterItem | CustomItem;
}

function DeleteItemPopup({ onClose, characterItem }: Readonly<DeleteItemPopupProps>) {
    const { t } = useTranslation();
    const { removeItem } = useItemManagement();
    const { showAlert } = usePopup();
    const [quantity, setQuantity] = useInputNumberState(characterItem.quantity);
    const [hasInvalidQuantity, setHasInvalidQuantity] = useState(false);

    const itemName = getDisplayName(characterItem, t);
    const isQuantityValid = quantity !== '' && quantity >= 1 && quantity <= characterItem.quantity;

    const handleQuantityChange = (value: string) => {
        const parsed = Number.parseInt(value, 10);
        if (value === '' || Number.isNaN(parsed)) {
            setQuantity('');
            setHasInvalidQuantity(true);
        } else if (parsed >= 1 && parsed <= characterItem.quantity) {
            setQuantity(parsed);
            setHasInvalidQuantity(false);
        }
    };

    const handleConfirm = () => {
        if (quantity === '' || quantity < 1 || quantity > characterItem.quantity) {
            setHasInvalidQuantity(true);
            return;
        }
        showAlert(
            removeItem(characterItem, quantity) ? t('itemDeleted') : t('itemNoLongerAvailable'),
        );
        onClose();
    };

    return (
        <BasePopup
            title="delete"
            onConfirm={handleConfirm}
            confirmLabel="delete"
            confirmVariant="danger"
            onClose={onClose}
            confirmDisabled={!isQuantityValid}
        >
            <p>{t('confirmDeleteItem', { quantity, itemName })}</p>
            <FormGrid>
                <Field label={t('quantity')} htmlFor="delete-quantity">
                    <input
                        id="delete-quantity"
                        type="number"
                        min="1"
                        max={characterItem.quantity}
                        value={quantity}
                        onChange={event => handleQuantityChange(event.target.value)}
                        aria-invalid={hasInvalidQuantity}
                    />
                </Field>
            </FormGrid>
        </BasePopup>
    );
}

export default DeleteItemPopup;
