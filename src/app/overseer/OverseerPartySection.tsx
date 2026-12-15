import { useTranslation } from 'react-i18next';
import Button from '@/shared/ui/Button.tsx';
import { PartyCodeBlock } from '@/app/party/PartyBlocks.tsx';

/**
 * The party part of Settings in the Overseer console: the code to share and leaving the party.
 * Switching back to a character is done from the character list in Settings.
 */
function OverseerPartySection({
    code,
    onLeave,
}: Readonly<{ code: string | null; onLeave: () => void }>) {
    const { t } = useTranslation();

    if (!code) {
        return <p className="party-hint">{t('overseerNoParty')}</p>;
    }

    return (
        <div className="party-body">
            <PartyCodeBlock code={code} />
            <Button variant="danger" onClick={onLeave}>
                {t('partyLeave')}
            </Button>
        </div>
    );
}

export default OverseerPartySection;
