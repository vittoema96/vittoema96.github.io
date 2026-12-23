import type { MapMarker } from '@/features/map/mapMarkerTypes.ts';
import { mojaveMarkers } from '@/features/map/mapMarkers.ts';
import { commonwealthMarkers } from '@/features/map/commonwealthMarkers.ts';
import { capitalWastelandMarkers } from '@/features/map/capitalWastelandMarkers.ts';
import type { MapRegion } from '@/services/UISettingsManager.ts';

/** Every marker of each region. */
export const REGION_MARKERS: Record<MapRegion, ReadonlyArray<MapMarker>> = {
    mojave: mojaveMarkers,
    commonwealth: commonwealthMarkers,
    capitalWasteland: capitalWastelandMarkers,
};

export const REGION_MAP_IMAGES: Record<MapRegion, string> = {
    mojave: '/img/png/map.png',
    commonwealth: '/img/webp/Commonwealth.webp',
    capitalWasteland: '/img/webp/CapitalWasteland.webp',
};

/** The marker with this code, in any region. */
export function findMarker(code: string): MapMarker | undefined {
    return Object.values(REGION_MARKERS)
        .flat()
        .find(marker => marker.code === code);
}
