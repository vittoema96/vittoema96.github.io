import { useTranslation } from 'react-i18next';

/** Filled when the member is online. */
function PartyStatusDot({ online }: Readonly<{ online: boolean }>) {
    const { t } = useTranslation();
    return (
        <span
            className={online ? 'status-dot is-online' : 'status-dot'}
            role="img"
            aria-label={t(online ? 'partyOnline' : 'partyOffline')}
        />
    );
}

export default PartyStatusDot;
