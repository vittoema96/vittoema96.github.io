import { useTranslation } from 'react-i18next';
import type { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { canTransferItem } from '@/features/character/save/inventoryOps.ts';
import { useOptionalParty } from '@/app/party/PartyProvider.tsx';
import { OVERSEER_ORIGIN } from '@/features/party/partyPool.ts';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import SendItemPopup from '@/app/party/SendItemPopup.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';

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
    // Null in the Overseer's read-only view of a sheet: nothing can be sent from there.
    const party = useOptionalParty();
    const { open } = usePopup();
    // The Overseer is listed in the roster but does not receive items.
    const recipients =
        party?.members.filter(member => !member.self && member.origin !== OVERSEER_ORIGIN) ?? [];
    if (!party?.inParty || recipients.length === 0 || !canTransferItem(characterItem)) {
        return null;
    }
    return (
        <IconButton
            icon="fas fa-paper-plane"
            label={t('partySend')}
            onClick={e => {
                e.stopPropagation();
                onOpen();
                open(SendItemPopup, { characterItem, recipients, onSend: party.sendItem });
            }}
        />
    );
}

export default SendItemButton;
