import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { PanzoomEventDetail } from '@panzoom/panzoom';
import { usePanzoom } from '@/app/map/usePanzoom.ts';
import MapMarkerItem, {
    MARKER_TEXT_THRESHOLD,
    type MarkerReach,
} from '@/app/map/MapMarkerItem.tsx';
import { REGION_MAP_IMAGES } from '@/app/map/regionMarkers.ts';
import type { MapMarker } from '@/features/map/mapMarkerTypes.ts';
import type { MapRegion } from '@/services/UISettingsManager.ts';
import './MapTab.css';

type Props = Readonly<{
    region: MapRegion;
    markers: ReadonlyArray<MapMarker>;
    onMarkerPress?: (code: string) => void;
    onMarkerLongPress?: (code: string) => void;
    /** How many players have each marker (Overseer map); none = the player's own map. */
    reachOf?: (code: string) => MarkerReach;
    /** Shown under the map (the player's unlock form). */
    children?: ReactNode;
}>;

/**
 * A region map with pan and zoom and the given markers. Markers keep their size when zooming; the
 * one closest to the centre shows its name once zoomed in. Used by the player's MAP tab and the
 * Overseer's.
 */
function MapView({ region, markers, onMarkerPress, onMarkerLongPress, reachOf, children }: Props) {
    const { mapRef } = usePanzoom();
    const [scale, setScale] = useState<number>(1);
    const [activeMarkerCode, setActiveMarkerCode] = useState<string | null>(null);
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const markerRefs = useRef<Record<string, HTMLDivElement | null>>({});

    const updateActiveMarker = useCallback(
        (nextScale = scale) => {
            if (nextScale <= MARKER_TEXT_THRESHOLD || markers.length === 0) {
                setActiveMarkerCode(null);
                return;
            }

            const viewport = viewportRef.current;

            if (!viewport) {
                setActiveMarkerCode(null);
                return;
            }

            const viewportRect = viewport.getBoundingClientRect();
            const viewportCenterX = viewportRect.left + viewportRect.width / 2;
            const viewportCenterY = viewportRect.top + viewportRect.height / 2;

            let closestMarkerCode: string | null = null;
            let closestDistance = Number.POSITIVE_INFINITY;

            for (const marker of markers) {
                const markerElement = markerRefs.current[marker.code];

                if (!markerElement) {
                    continue;
                }

                const markerRect = markerElement.getBoundingClientRect();
                const markerCenterX = markerRect.left + markerRect.width / 2;
                const markerCenterY = markerRect.top + markerRect.height / 2;
                const distance =
                    (markerCenterX - viewportCenterX) ** 2 + (markerCenterY - viewportCenterY) ** 2;

                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestMarkerCode = marker.code;
                }
            }

            setActiveMarkerCode(closestMarkerCode);
        },
        [scale, markers],
    );

    // Unscales markers
    useEffect(() => {
        const img = mapRef.current;
        if (!img) {
            return;
        }

        let animationFrameId: number | null = null;

        const syncTransform = (event: CustomEvent<PanzoomEventDetail>) => {
            setScale(event.detail.scale);
            if (animationFrameId !== null) {
                cancelAnimationFrame(animationFrameId);
            }

            animationFrameId = requestAnimationFrame(() => {
                updateActiveMarker(event.detail.scale);
            });
        };

        img.addEventListener('panzoomchange', syncTransform as EventListener);
        return () => {
            if (animationFrameId !== null) {
                cancelAnimationFrame(animationFrameId);
            }

            img.removeEventListener('panzoomchange', syncTransform as EventListener);
        };
    }, [mapRef, updateActiveMarker]);

    useEffect(() => {
        updateActiveMarker();
    }, [updateActiveMarker]);

    useEffect(() => {
        const handleResize = () => {
            updateActiveMarker();
        };

        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
        };
    }, [updateActiveMarker]);

    return (
        <section className="tabContent map-tab">
            <div ref={viewportRef} className="map-viewport">
                <div
                    ref={mapRef}
                    className="map-surface"
                    style={{ backgroundImage: `url(${REGION_MAP_IMAGES[region]})` }}
                >
                    {markers.map(marker => (
                        <MapMarkerItem
                            key={marker.code}
                            marker={marker}
                            scale={scale}
                            activeMarkerCode={activeMarkerCode}
                            markerRefs={markerRefs}
                            {...(onMarkerPress ? { onPress: onMarkerPress } : {})}
                            {...(onMarkerLongPress ? { onLongPress: onMarkerLongPress } : {})}
                            {...(reachOf ? { reach: reachOf(marker.code) } : {})}
                        />
                    ))}
                </div>
            </div>
            {children}
        </section>
    );
}

export default MapView;
