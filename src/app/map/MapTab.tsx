import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useTranslation } from 'react-i18next';
import MapView from '@/app/map/MapView.tsx';
import { REGION_MARKERS } from '@/app/map/regionMarkers.ts';
import type { MapRegion } from '@/services/UISettingsManager.ts';
import { useMapRegion } from '@/app/map/useMapRegion.ts';
import Button from '@/shared/ui/Button.tsx';

const SHOW_ALL = true; // For debug only – works only when __APP_VERSION__ is not set (dev server)

function MapTab() {
    const region = useMapRegion();
    return <RegionMap key={region} region={region} />;
}

function RegionMap({ region }: Readonly<{ region: MapRegion }>) {
    const { t } = useTranslation();
    const { character, updateCharacter, readOnly } = useCharacter();
    const regionMarkers = REGION_MARKERS[region];
    const [code, setCode] = useState('');
    const { showConfirm } = usePopup();

    const handleLongPress = useCallback(
        (markerCode: string) => {
            showConfirm(
                t('deleteMarker'),
                () => {
                    updateCharacter(prev => ({
                        mapCodes: prev.mapCodes.filter(m => m !== markerCode),
                    }));
                },
                { danger: true },
            );
        },
        [showConfirm, t, updateCharacter],
    );

    const visibleMarkers = useMemo(() => {
        const showAll = SHOW_ALL && __APP_VERSION__.includes('BUILD_VERSION');
        return regionMarkers.filter(m => showAll || character.mapCodes.includes(m.code));
    }, [regionMarkers, character.mapCodes]);

    const handleUnlockLocation = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (code.length !== 4) {
            return;
        }
        const marker = regionMarkers.some(m => m.code === code);
        if (marker) {
            updateCharacter(prev => ({
                mapCodes: prev.mapCodes.includes(code) ? prev.mapCodes : [...prev.mapCodes, code],
            }));
        }
        setCode('');
    };

    return (
        <MapView
            region={region}
            markers={visibleMarkers}
            {...(readOnly ? {} : { onMarkerLongPress: handleLongPress })}
        >
            {!readOnly && (
                <form className="map-unlock-form" onSubmit={handleUnlockLocation}>
                    <input
                        type="text"
                        aria-label={t('mapLocationCode')}
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={4}
                        placeholder="○○○○"
                        value={code}
                        onChange={e => setCode(e.currentTarget.value.toLowerCase())}
                    />
                    <Button type="submit" variant="primary">
                        {t('unlock')}
                    </Button>
                </form>
            )}
        </MapView>
    );
}

export default MapTab;
