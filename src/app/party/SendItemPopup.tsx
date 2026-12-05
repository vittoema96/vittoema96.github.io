import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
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
            <hr />
            <div className="row l-distributed">
                <span>{getDisplayName(characterItem, t)}</span>
                {maxQuantity > 1 && (
                    <div className="row l-centered">
                        <span className="h3">×</span>
                        <input
                            type="number"
                            min="1"
                            max={maxQuantity}
                            value={quantity}
                            onChange={event => handleQuantityChange(event.target.value)}
                            aria-label={t('quantity')}
                            style={{ width: '5rem' }}
                        />
                    </div>
                )}
            </div>

            <hr />

            <span className="h5">{t('partySendTo')}</span>
            <div className="stack" role="radiogroup" aria-label={t('partySendTo')}>
                {recipients.map(member => {
                    const selected = member.memberId === recipientId;
                    return (
                        <button
                            key={member.memberId}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className="row l-distributed u-padding-m u-rounded-s"
                            onClick={() => setRecipientId(member.memberId)}
                            style={{
                                border: selected
                                    ? 'var(--border-primary-thick)'
                                    : 'var(--border-secondary-thin)',
                                backgroundColor: selected
                                    ? 'var(--secondary-color)'
                                    : 'transparent',
                            }}
                        >
                            <span
                                className="h4"
                                style={{ overflowWrap: 'anywhere', textAlign: 'start' }}
                            >
                                {member.name || t('partyUnnamed')}
                            </span>
                            <span className="h5 party-status">
                                <span
                                    className={
                                        member.online
                                            ? 'party-status__dot is-online'
                                            : 'party-status__dot'
                                    }
                                >
                                    {member.online ? '●' : '○'}
                                </span>{' '}
                                {t(member.online ? 'partyOnline' : 'partyOffline')}
                            </span>
                        </button>
                    );
                })}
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
