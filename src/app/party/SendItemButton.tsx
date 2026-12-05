import { useTranslation } from 'react-i18next';
import type { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { canTransferItem } from '@/features/character/save/inventoryOps.ts';
import { useParty } from '@/app/party/PartyProvider.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import SendItemPopup from '@/app/party/SendItemPopup.tsx';

/**
 * Button of an inventory row's long-press overlay that opens the send popup. Renders nothing
 * outside a party with someone else in it, or for items that cannot be transferred. It reads the
 * party context itself, so party updates re-render only this button, not every inventory row.
 */
function SendItemButton({
    characterItem,
    onOpen,
}: Readonly<{ characterItem: CharacterItem | CustomItem; onOpen: () => void }>) {
    const { t } = useTranslation();
    const party = useParty();
    const { open } = usePopup();
    const recipients = party.members.filter(member => !member.self);
    if (!party.inParty || recipients.length === 0 || !canTransferItem(characterItem)) {
        return null;
    }
    return (
        <button
            className="send-button"
            onClick={e => {
                e.stopPropagation();
                onOpen();
                open(SendItemPopup, { characterItem, recipients, onSend: party.sendItem });
            }}
            title={t('partySend')}
            aria-label={t('partySend')}
        >
            <i className="fas fa-paper-plane"></i>
        </button>
    );
}

export default SendItemButton;
