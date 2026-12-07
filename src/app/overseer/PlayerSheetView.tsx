import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import StatTab from '@/app/character/StatTab.tsx';
import InvTab from '@/app/inventory/InvTab.tsx';
import DataTab from '@/app/feats/DataTab.tsx';
import MapTab from '@/app/map/MapTab.tsx';
import CompanionTab from '@/app/companion/CompanionTab.tsx';
import TabButton, { type TabType } from '@/app/shell/TabButton.tsx';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import { ReadOnlyCharacterProvider } from '@/app/character/CharacterContext.tsx';
import { PopupOutlet, PopupProvider } from '@/app/shell/PopupContext.tsx';
import type { RosterMember } from '@/app/party/useGroup.ts';
import type { SheetSnapshot } from '@/features/party/sheetSnapshot.ts';
import IconButton from '@/shared/ui/IconButton.tsx';

/** The player's own tabs, settings excepted; the companion one only when there is a companion. */
const SHEET_TABS = {
    companion: CompanionTab,
    stat: StatTab,
    inv: InvTab,
    data: DataTab,
    map: MapTab,
} as const;
type SheetTab = keyof typeof SHEET_TABS & TabType;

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
    const tabs = (Object.keys(SHEET_TABS) as SheetTab[]).filter(
        id => id !== 'companion' || hasCompanion,
    );
    const shownTab = tabs.includes(tab) ? tab : 'stat';
    const Tab = SHEET_TABS[shownTab];

    return (
        <div className="overseer-sheet">
            <div className="row overseer-sheet__bar">
                <IconButton
                    icon="fas fa-arrow-left"
                    label={t('overseerBackToParty')}
                    onClick={onBack}
                />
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
            <ReadOnlyCharacterProvider save={sheet.save}>
                <PopupProvider withOutlet readOnly>
                    <div
                        className={`overseer-sheet__body${shownTab === 'map' ? ' map-panel' : ''}`}
                        key={memberId}
                    >
                        <Tab />
                    </div>
                    <PopupOutlet />
                </PopupProvider>
            </ReadOnlyCharacterProvider>
        </div>
    );
}

export default PlayerSheetView;
