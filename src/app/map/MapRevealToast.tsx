import { useTranslation } from 'react-i18next';

/** One marker revealed: by the Overseer to a player (sent), or to this character (received). */
export type MapRevealLogEntry = {
    /** Marker name. */
    marker: string;
    /** The player it was sent to: member id and name (empty when they have none). */
    to?: { memberId: string; name: string };
};

/**
 * Content of the toast that lists every marker revealed while it stays open, styled like the
 * item transfer toast. Sent reveals are grouped by the players who received them.
 */
function MapRevealToast({
    entries,
    direction,
    partyIds = [],
}: Readonly<{
    entries: MapRevealLogEntry[];
    direction: 'sent' | 'received';
    /** Member ids of every player (sent only): a marker revealed to all of them says "Party". */
    partyIds?: string[];
}>) {
    const { t } = useTranslation();

    if (direction === 'received') {
        return (
            <div className="transfer-toast">
                <strong>{t('mapMarkersReceived')}</strong>
                <ul>
                    {[...new Set(entries.map(entry => entry.marker))].map(marker => (
                        <li key={marker}>{marker}</li>
                    ))}
                </ul>
            </div>
        );
    }

    // Each marker's recipients (by member id: players with the same name stay apart), then the
    // markers grouped by the same recipients. A marker every player received goes under "Party".
    const recipientsOf = new Map<string, Map<string, string>>();
    for (const { to, marker } of entries) {
        if (to) {
            recipientsOf.set(
                marker,
                (recipientsOf.get(marker) ?? new Map()).set(to.memberId, to.name),
            );
        }
    }
    const groups = new Map<string, { label: string; markers: string[] }>();
    for (const [marker, recipients] of recipientsOf) {
        const toParty = partyIds.length > 0 && partyIds.every(id => recipients.has(id));
        const ids = [...recipients.keys()].sort();
        const key = toParty ? '' : ids.join(',');
        const label = toParty
            ? t('mapRevealToParty')
            : t('partyTo', {
                  name: ids.map(id => recipients.get(id) || t('partyUnnamed')).join(', '),
              });
        const group = groups.get(key) ?? { label, markers: [] };
        groups.set(key, { ...group, markers: [...group.markers, marker] });
    }
    return (
        <div className="transfer-toast">
            <strong>{t('mapMarkersSent')}</strong>
            <ul>
                {[...groups].map(([key, { label, markers }]) => (
                    <li key={key}>
                        {label}
                        <ul>
                            {markers.map(marker => (
                                <li key={marker}>{marker}</li>
                            ))}
                        </ul>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default MapRevealToast;
