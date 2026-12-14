import { RefObject } from 'react';
import { useLongPress } from '@/shared/hooks/useLongPress.ts';
import MapMarkerIcon from '@/app/map/MapMarkerIcon.tsx';
import { MapMarker } from '@/features/map/mapMarkerTypes.ts';

const MARKER_SIZE_PX = '20px';
export const MARKER_TEXT_THRESHOLD = 2.5;

/**
 * How many players have a marker, on the Overseer map. `unlocked` includes the `pending` ones:
 * revealed, but not yet received by the player.
 */
export type MarkerReach = { unlocked: number; pending: number; players: number };

export type MapMarkerItemProps = Readonly<{
    marker: MapMarker;
    scale: number;
    activeMarkerCode: string | null;
    markerRefs: RefObject<Record<string, HTMLDivElement | null>>;
    onPress?: (code: string) => void;
    onLongPress?: (code: string) => void;
    reach?: MarkerReach;
}>;

function reachClass(reach: MarkerReach | undefined): string {
    if (!reach) {
        return '';
    }
    if (reach.unlocked === 0) {
        return ' map-marker--none';
    }
    return reach.unlocked < reach.players ? ' map-marker--some' : '';
}

function MapMarkerItem({
    marker,
    scale,
    activeMarkerCode,
    markerRefs,
    onPress,
    onLongPress,
    reach,
}: MapMarkerItemProps) {
    const longPressHandlers = useLongPress(() => {
        onLongPress?.(marker.code);
    });

    return (
        <div
            key={marker.code}
            className={`map-marker${reachClass(reach)}`}
            ref={element => {
                markerRefs.current[marker.code] = element;
            }}
            style={{
                position: 'absolute',
                pointerEvents: 'auto',
                left: `${marker.x}%`,
                top: `${marker.y}%`,
                transform: `translate(-50%, -50%) scale(${1 / (scale ?? 1)})`,
                zIndex: marker.code === activeMarkerCode ? 10 : 1,
            }}
            {...longPressHandlers}
            {...(onPress ? { onClick: () => onPress(marker.code) } : {})}
            onContextMenu={e => e.preventDefault()}
        >
            {scale > MARKER_TEXT_THRESHOLD && marker.code === activeMarkerCode && (
                <span
                    style={{
                        position: 'absolute',
                        bottom: '100%',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        pointerEvents: 'none',
                        textAlign: 'center',
                        width: 'max-content',
                        maxWidth: '140px',
                        whiteSpace: 'normal',
                        wordWrap: 'break-word',
                        textShadow: [
                            '-1px -1px 0 var(--background-color)',
                            ' 1px -1px 0 var(--background-color)',
                            '-1px  1px 0 var(--background-color)',
                            ' 1px  1px 0 var(--background-color)',
                            '0 0 6px var(--background-color)',
                        ].join(','),
                    }}
                >
                    {marker.id}
                </span>
            )}
            <div id={marker.code}>
                <MapMarkerIcon
                    category={marker.category}
                    size={MARKER_SIZE_PX}
                    {...(marker.iconKey ? { iconKey: marker.iconKey } : {})}
                />
            </div>
            {reach &&
                reach.unlocked > 0 &&
                (reach.unlocked < reach.players || reach.pending > 0) && (
                    <span className="map-marker__reach">
                        {reach.unlocked > reach.pending && reach.unlocked - reach.pending}
                        {reach.pending > 0 && (
                            <span className="map-marker__pending">+{reach.pending}</span>
                        )}
                        /{reach.players}
                    </span>
                )}
        </div>
    );
}

export default MapMarkerItem;
