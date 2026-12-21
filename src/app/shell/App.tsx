import React, { useMemo, useState } from 'react';
import CompanionTab from '@/app/companion/CompanionTab.tsx';
import StatTab from '@/app/character/StatTab.tsx';
import InvTab from '@/app/inventory/InvTab.tsx';
import DataTab from '@/app/feats/DataTab.tsx';
import MapTab from '@/app/map/MapTab.tsx';
import SettingsTab from '@/app/settings/SettingsTab.tsx';
import TabButton, { TabType } from '@/app/shell/TabButton.tsx';
import {
    type AllocationAlert,
    getCompanionAllocationAlert,
    getStatAllocationAlert,
} from '@/app/character/allocationAlert.ts';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { FitText } from '@/shared/ui/FitText.tsx';
import AppHeaderData from '@/app/shell/AppHeaderData.tsx';
import PartyHeaderSection from '@/app/party/PartyHeaderSection.tsx';
import { PartyProvider } from '@/app/party/PartyProvider.tsx';
import { PopupOutlet } from '@/app/shell/PopupContext.tsx';
import useIsDesktop from '@/shared/hooks/useIsDesktop.ts';
import { Character } from '@/features/character/model/types.ts';

const TABS: Record<TabType, React.ComponentType<any>> = {
    companion: CompanionTab,
    stat: StatTab,
    inv: InvTab,
    data: DataTab,
    map: MapTab,
    settings: SettingsTab,
} as const;

// Condition = true means SHOW the locked tab
const LOCKED_TABS: Partial<Record<TabType, (c: Character) => boolean>> = {
    companion: (c: Character) => c.companion !== undefined,
};

const getKeys = <T extends object>(obj: T) => Object.keys(obj) as Array<keyof T>;

function AppContent() {
    const { character } = useCharacter();
    const [activeTab, setActiveTab] = useState<TabType>('stat');
    const isDesktop = useIsDesktop(); // Split screen if width < 900px

    const visibleTabs = useMemo(() => {
        const allTabs = getKeys(TABS);
        return allTabs.filter(tabType => {
            return !LOCKED_TABS[tabType] || LOCKED_TABS[tabType](character);
        });
    }, [character]);

    // Desktop: right panel shows all tabs except 'stat' (stat is always on the left)
    const rightPanelTabs = useMemo(() => visibleTabs.filter(t => t !== 'stat'), [visibleTabs]);

    // Desktop: if the user had 'stat' selected, default to the first right-panel tab
    const desktopRightActiveTab: TabType = activeTab === 'stat' ? 'inv' : activeTab;

    // Points to assign or overspent, shown as a dot on the tab button
    const tabAlerts: Partial<Record<TabType, AllocationAlert>> = {
        stat: getStatAllocationAlert(character),
        companion: getCompanionAllocationAlert(character),
    };

    const ActiveTabComponent = TABS[activeTab];
    const DesktopRightComponent = TABS[desktopRightActiveTab];

    const appHeader = (
        <header className="app-header">
            <PartyHeaderSection />
            <div className="app-header__title">
                <FitText maxSize={35}>Pip-Boy 3000</FitText>
            </div>
            <AppHeaderData />
        </header>
    );

    /* ── Desktop layout: split screen ── */
    if (isDesktop) {
        return (
            <>
                {appHeader}
                <hr />
                <div className="l-desktop-layout">
                    {/* Left panel: StatTab sempre visibile — stesso <main> delle altre tab */}
                    <div className="l-desktop-stat-panel">
                        <main>
                            <StatTab />
                        </main>
                    </div>

                    {/* Right panel: navigator + tab attiva */}
                    <div className="l-desktop-right-panel">
                        <nav>
                            {rightPanelTabs.map(tabType => (
                                <TabButton
                                    key={tabType}
                                    onClick={() => setActiveTab(tabType)}
                                    tabType={tabType}
                                    active={desktopRightActiveTab === tabType}
                                    alert={tabAlerts[tabType]}
                                />
                            ))}
                        </nav>
                        <main className={desktopRightActiveTab === 'map' ? 'map-panel' : undefined}>
                            <DesktopRightComponent />
                        </main>
                    </div>
                </div>
            </>
        );
    }

    /* ── Mobile layout (default) ── */
    return (
        <>
            {appHeader}
            <hr />

            {/* Tab Navigation */}
            <nav>
                {visibleTabs.map(tabType => (
                    <TabButton
                        key={tabType}
                        onClick={() => setActiveTab(tabType)}
                        tabType={tabType}
                        active={activeTab === tabType}
                        alert={tabAlerts[tabType]}
                    />
                ))}
            </nav>

            {/* Tab Content - Only render active tab for better performance */}
            <main className={activeTab === 'map' ? 'map-panel' : undefined}>
                <ActiveTabComponent />
            </main>
        </>
    );
}

export default function App() {
    return (
        <PartyProvider>
            <AppContent />
            {/* Popups render inside the party, so dice rolls can change the group AP. */}
            <PopupOutlet />
        </PartyProvider>
    );
}
