import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import PartyStatusDot from '@/app/party/PartyStatusDot.tsx';
import type { GenericPopupProps } from '@/shared/ui/types.ts';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import type { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { getDisplayName } from '@/features/item/display.ts';
import { MAX_TRANSFER_QUANTITY } from '@/features/party/itemTransfer.ts';
import type { RosterMember } from '@/app/party/useGroup.ts';
import type { SendItem } from '@/app/party/useItemTransfers.ts';

export interface SendItemPopupProps extends GenericPopupProps {
    characterItem: CharacterItem | CustomItem;
    /** The other members of the party (popups render outside the party provider). */
    recipients: RosterMember[];
    onSend: SendItem;
}

/** Long press on an item → send: pick a party member and how many items of the stack to send. */
function SendItemPopup({
    onClose,
    characterItem,
    recipients,
    onSend,
}: Readonly<SendItemPopupProps>) {
    const { t } = useTranslation();
    const maxQuantity = Math.min(characterItem.quantity, MAX_TRANSFER_QUANTITY);
    const [quantity, setQuantity] = useInputNumberState(1);
    const [recipientId, setRecipientId] = useState(
        recipients.length === 1 ? recipients[0]!.memberId : '',
    );
    const recipient = recipients.find(member => member.memberId === recipientId);
    const isQuantityValid = quantity !== '' && quantity >= 1 && quantity <= maxQuantity;

    const handleQuantityChange = (value: string) => {
        const parsed = Number.parseInt(value, 10);
        if (value === '' || Number.isNaN(parsed)) {
            setQuantity('');
        } else if (parsed >= 1 && parsed <= maxQuantity) {
            setQuantity(parsed);
        }
    };

    const handleConfirm = () => {
        if (recipient && isQuantityValid) {
            void onSend(recipient, characterItem, quantity);
        }
    };

    return (
        <BasePopup
            title="partySendItemTitle"
            confirmLabel="partySend"
            onConfirm={handleConfirm}
            onClose={onClose}
            confirmDisabled={!recipient || !isQuantityValid}
        >
            <p className="no-margin">{getDisplayName(characterItem, t)}</p>
            {maxQuantity > 1 && (
                <FormGrid>
                    <Field label={t('quantity')} htmlFor="send-quantity">
                        <input
                            id="send-quantity"
                            type="number"
                            min="1"
                            max={maxQuantity}
                            value={quantity}
                            onChange={event => handleQuantityChange(event.target.value)}
                        />
                    </Field>
                </FormGrid>
            )}

            <SectionHeader level="sub" title={t('partySendTo')} />
            <div className="list" role="radiogroup" aria-label={t('partySendTo')}>
                {recipients.map(member => (
                    <ListRow
                        key={member.memberId}
                        selectRole="radio"
                        selected={member.memberId === recipientId}
                        onSelect={() => setRecipientId(member.memberId)}
                        lead={<PartyStatusDot online={member.online} />}
                        title={member.name || t('partyUnnamed')}
                        subtitle={t(member.online ? 'partyOnline' : 'partyOffline')}
                    />
                ))}
            </div>
            {recipient && !recipient.online && (
                <p className="party-hint">
                    {t('partySendOfflineHint', { name: recipient.name || t('partyUnnamed') })}
                </p>
            )}
        </BasePopup>
    );
}

export default SendItemPopup;
