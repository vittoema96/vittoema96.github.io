import { createElement, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import MapView from '@/app/map/MapView.tsx';
import MapRevealToast, { type MapRevealLogEntry } from '@/app/map/MapRevealToast.tsx';
import type { MarkerReach } from '@/app/map/MapMarkerItem.tsx';
import { REGION_MARKERS } from '@/app/map/regionMarkers.ts';
import { useMapRegion } from '@/app/map/useMapRegion.ts';
import type { RosterMember } from '@/app/party/useGroup.ts';
import type { PartySheets } from '@/app/overseer/useSheets.ts';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import type { MapMarker } from '@/features/map/mapMarkerTypes.ts';
import { now as clockNow } from '@/features/party/clock.ts';
import { publishMapReveal } from '@/features/party/groupRelay.ts';
import { deriveGroupSecret } from '@/features/party/groupSync.ts';
import { newTransferId } from '@/features/party/itemTransfer.ts';
import { MAP_REVEAL_TTL_S, serializeMapReveal } from '@/features/party/mapReveal.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';

const MAP_REVEAL_TOAST_ID = 'map-reveals-sent';

type Props = Readonly<{
    code: string | null;
    players: RosterMember[];
    partySheets: PartySheets;
}>;

/**
 * Overseer → MAP: every marker of the region, faint when no player has it, with a count when only
 * some do. Tapping a marker reveals it to the chosen players (all of them by default). What each
 * player has comes from their published sheet.
 */
function OverseerMapTab({ code, players, partySheets }: Props) {
    const { t } = useTranslation();
    const region = useMapRegion();
    const { showToast } = usePopup();
    const [openCode, setOpenCode] = useState<string | null>(null);
    const logRef = useRef<MapRevealLogEntry[]>([]);
    const markers = REGION_MARKERS[region];

    const unlockedBy = useMemo(() => {
        const byPlayer = new Map<string, ReadonlySet<string>>();
        for (const player of players) {
            const sheet = partySheets.sheets.get(player.memberId);
            byPlayer.set(player.memberId, new Set(sheet?.save.mapCodes ?? []));
        }
        return byPlayer;
    }, [players, partySheets.sheets]);

    const reachOf = useCallback(
        (markerCode: string): MarkerReach => ({
            unlocked: players.filter(p => unlockedBy.get(p.memberId)?.has(markerCode)).length,
            players: players.length,
        }),
        [players, unlockedBy],
    );

    const reveal = async (marker: MapMarker, recipients: RosterMember[]) => {
        if (!code) {
            return;
        }
        const secret = await deriveGroupSecret(code);
        const results = await Promise.all(
            recipients.map(async player => {
                const id = newTransferId();
                try {
                    return await publishMapReveal(secret, {
                        revealId: id,
                        recipientId: player.memberId,
                        content: serializeMapReveal({
                            id,
                            to: player.memberId,
                            code: marker.code,
                            sentAt: clockNow(),
                        }),
                        ttlSeconds: MAP_REVEAL_TTL_S,
                    });
                } catch (error) {
                    console.error('Map reveal could not be published', error);
                    return 0;
                }
            }),
        );
        const failed = recipients.filter((_, index) => results[index]! < 1);
        if (failed.length > 0) {
            const names = failed.map(player => player.name || t('partyUnnamed')).join(', ');
            showToast(t('mapRevealFailed', { names }));
            return;
        }
        // Every reveal sent while the toast stays open is listed in it, as for item transfers.
        logRef.current = [
            ...logRef.current,
            ...recipients.map(player => ({
                marker: marker.id,
                to: { memberId: player.memberId, name: player.name },
            })),
        ];
        showToast(
            createElement(MapRevealToast, {
                entries: logRef.current,
                direction: 'sent',
                partyIds: players.map(player => player.memberId),
            }),
            'info',
            {
                id: MAP_REVEAL_TOAST_ID,
                onDismiss: () => {
                    logRef.current = [];
                },
            },
        );
    };

    const openMarker = markers.find(marker => marker.code === openCode);
    const canReveal = code !== null && players.length > 0;

    return (
        <>
            <MapView
                key={region}
                region={region}
                markers={markers}
                {...(canReveal ? { onMarkerPress: setOpenCode, reachOf } : {})}
            />
            {openMarker && (
                <RevealPopup
                    marker={openMarker}
                    players={players}
                    unlockedBy={unlockedBy}
                    onReveal={recipients => void reveal(openMarker, recipients)}
                    onClose={() => setOpenCode(null)}
                />
            )}
        </>
    );
}

type RevealPopupProps = Readonly<{
    marker: MapMarker;
    players: RosterMember[];
    unlockedBy: ReadonlyMap<string, ReadonlySet<string>>;
    onReveal: (recipients: RosterMember[]) => void;
    onClose: () => void;
}>;

/**
 * The players to reveal a marker to. The dot works as a checkbox: filled for those who already
 * have the marker (they cannot be picked) and for those picked; everyone is picked by default.
 */
function RevealPopup({ marker, players, unlockedBy, onReveal, onClose }: RevealPopupProps) {
    const { t } = useTranslation();
    const has = (player: RosterMember) => unlockedBy.get(player.memberId)?.has(marker.code);
    const [selected, setSelected] = useState<ReadonlySet<string>>(
        () => new Set(players.filter(player => !has(player)).map(player => player.memberId)),
    );
    const recipients = players.filter(player => selected.has(player.memberId) && !has(player));

    const toggle = (memberId: string) =>
        setSelected(previous => {
            const next = new Set(previous);
            if (!next.delete(memberId)) {
                next.add(memberId);
            }
            return next;
        });

    return (
        <BasePopup
            title={marker.id}
            confirmLabel="unlock"
            confirmDisabled={recipients.length === 0}
            onConfirm={() => onReveal(recipients)}
            onClose={onClose}
        >
            <div className="list">
                {players.map(player => {
                    const unlocked = has(player);
                    const checked = unlocked || selected.has(player.memberId);
                    return (
                        <ListRow
                            key={player.memberId}
                            lead={
                                <span
                                    className={checked ? 'status-dot is-online' : 'status-dot'}
                                    role="img"
                                    aria-label={t(
                                        unlocked ? 'mapRevealAlreadyUnlocked' : 'mapRevealMissing',
                                    )}
                                />
                            }
                            title={player.name || t('partyUnnamed')}
                            disabled={unlocked}
                            onSelect={() => toggle(player.memberId)}
                        />
                    );
                })}
            </div>
        </BasePopup>
    );
}

export default OverseerMapTab;
