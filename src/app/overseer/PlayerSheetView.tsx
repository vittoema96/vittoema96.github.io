import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import StatTab from '@/app/character/StatTab.tsx';
import InvTab from '@/app/inventory/InvTab.tsx';
import DataTab from '@/app/feats/DataTab.tsx';
import MapTab from '@/app/map/MapTab.tsx';
import CompanionTab from '@/app/companion/CompanionTab.tsx';
import TabButton, { type TabType } from '@/app/shell/TabButton.tsx';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import { ReadOnlyCharacterProvider, useCharacter } from '@/app/character/CharacterContext.tsx';
import { PopupOutlet, PopupProvider } from '@/app/shell/PopupContext.tsx';
import { useWeightUnit } from '@/app/settings/useWeightUnit.ts';
import type { RosterMember } from '@/app/party/useGroup.ts';
import type { SheetSnapshot } from '@/features/party/sheetSnapshot.ts';
import IconButton from '@/shared/ui/IconButton.tsx';
import { formatWeight } from '@/shared/utils/weight.ts';
import { downloadJson } from '@/shared/utils/download.ts';
import { toExportFile } from '@/features/character/save/characterFile.ts';
import useIsDesktop from '@/shared/hooks/useIsDesktop.ts';

/** The player's own tabs, settings excepted; the companion one only when there is a companion. */
const SHEET_TABS = {
    companion: CompanionTab,
    stat: StatTab,
    inv: InvTab,
    data: DataTab,
    map: MapTab,
} as const;
type SheetTab = keyof typeof SHEET_TABS & TabType;

/**
 * The vitals of the header (HP, rads, caps, weight), kept on screen above the player's tabs
 * because the player's header is not part of the Overseer view. Read-only, like the sheet.
 */
function SheetVitals() {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const weightUnit = useWeightUnit();
    const hasRads = character.rads > 0;
    const overWeight = character.currentWeight > character.maxWeight;
    return (
        <dl className="overseer-sheet__vitals">
            <div>
                <dt>{t('hp')}</dt>
                <dd className={hasRads ? 'text-warning' : undefined}>
                    {character.currentHp} / {character.effectiveMaxHp}
                </dd>
            </div>
            <div>
                <dt>{t('radiation')}</dt>
                <dd className={hasRads ? 'text-warning' : undefined}>{character.rads}</dd>
            </div>
            <div>
                <dt>{t('caps')}</dt>
                <dd>{character.caps}</dd>
            </div>
            <div>
                <dt>{t('weight')}</dt>
                <dd className={overWeight ? 'text-warning' : undefined}>
                    {formatWeight(character.currentWeight, weightUnit)} /{' '}
                    {formatWeight(character.maxWeight, weightUnit)}
                </dd>
            </div>
        </dl>
    );
}

/** "dd/mm hh:mm" in the user's locale. */
export const formatSeen = (ms: number) =>
    new Date(ms).toLocaleString(undefined, {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });

/**
 * A party member's sheet as last published, with the player's own tabs. Read-only: the tabs run
 * on a context that ignores every change, and their popups open inside it.
 */
function PlayerSheetView({
    players,
    sheets,
    memberId,
    onSelect,
    onBack,
}: Readonly<{
    players: RosterMember[];
    sheets: Map<string, SheetSnapshot>;
    memberId: string;
    onSelect: (memberId: string) => void;
    onBack: () => void;
}>) {
    const { t } = useTranslation();
    const isDesktop = useIsDesktop();
    const [tab, setTab] = useState<SheetTab>('stat');
    const sheet = sheets.get(memberId);
    const withSheet = players.filter(player => sheets.has(player.memberId));
    const hasCompanion = useMemo(
        () => (sheet ? calculateCharacter(sheet.save).companion !== undefined : false),
        [sheet],
    );
    if (!sheet) {
        return null;
    }
    // The same backup file the player can export, from the sheet as last published
    const handleDownload = () => {
        const { fileName, json } = toExportFile(sheet.save, new Date(sheet.updatedAt));
        downloadJson(fileName, json);
    };
    const tabs = (Object.keys(SHEET_TABS) as SheetTab[]).filter(
        id => id !== 'companion' || hasCompanion,
    );
    const shownTab = tabs.includes(tab) ? tab : 'stat';
    const Tab = SHEET_TABS[shownTab];
    // Desktop: the stat tab stays on the left, the right panel shows the others (as in the player's app)
    const rightTabs = tabs.filter(id => id !== 'stat');
    const rightTab: SheetTab = shownTab === 'stat' ? 'inv' : shownTab;
    const RightTab = SHEET_TABS[rightTab];

    return (
        <div className="overseer-sheet">
            <div className="row overseer-sheet__bar">
                <IconButton
                    icon="fas fa-arrow-left"
                    label={t('overseerBackToParty')}
                    onClick={onBack}
                />
                <IconButton icon="fas fa-download" label={t('export')} onClick={handleDownload} />
                <select
                    aria-label={t('overseerPlayer')}
                    value={memberId}
                    onChange={e => onSelect(e.target.value)}
                >
                    {withSheet.map(player => (
                        <option key={player.memberId} value={player.memberId}>
                            {player.name || t('partyUnnamed')}
                        </option>
                    ))}
                </select>
            </div>
            <p className="party-hint overseer-sheet__hint">
                <i className="fas fa-lock" aria-hidden="true" />{' '}
                {t('overseerReadOnly', { date: formatSeen(sheet.updatedAt) })}
            </p>
            <ReadOnlyCharacterProvider save={sheet.save}>
                <SheetVitals />
                <PopupProvider withOutlet readOnly>
                    {isDesktop ? (
                        <div className="l-desktop-layout" key={memberId}>
                            <div className="l-desktop-stat-panel">
                                <main>
                                    <StatTab />
                                </main>
                            </div>
                            <div className="l-desktop-right-panel">
                                <nav className="overseer-sheet__tabs">
                                    {rightTabs.map(id => (
                                        <TabButton
                                            key={id}
                                            tabType={id}
                                            active={rightTab === id}
                                            onClick={() => setTab(id)}
                                        />
                                    ))}
                                </nav>
                                <main className={rightTab === 'map' ? 'map-panel' : undefined}>
                                    <RightTab />
                                </main>
                            </div>
                        </div>
                    ) : (
                        <>
                            <nav className="overseer-sheet__tabs">
                                {tabs.map(id => (
                                    <TabButton
                                        key={id}
                                        tabType={id}
                                        active={shownTab === id}
                                        onClick={() => setTab(id)}
                                    />
                                ))}
                            </nav>
                            <div
                                className={`overseer-sheet__body${shownTab === 'map' ? ' map-panel' : ''}`}
                                key={memberId}
                            >
                                <Tab />
                            </div>
                        </>
                    )}
                    <PopupOutlet />
                </PopupProvider>
            </ReadOnlyCharacterProvider>
        </div>
    );
}

export default PlayerSheetView;
