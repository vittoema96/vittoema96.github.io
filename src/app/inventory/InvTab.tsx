import { useTranslation } from 'react-i18next'
import { useInventoryFilter } from '@/app/inventory/useInventoryFilter.ts';
import InventoryList from '@/app/inventory/InventoryList.tsx';
import EquippedApparel from '@/app/inventory/EquippedApparel.tsx';
import ActiveEffectsDisplay from '@/app/character/ActiveEffectsDisplay.tsx';
import { useSubTab } from '@/shared/hooks/useSubTab.ts';

export const SUBTABS = [
    "weapon",
    "apparel",
    "aid",
    "ammo",
    "other",
] as const

// SpecialType includes both player and companion SPECIAL stats for polymorphic character structure
type SubtabType = (typeof SUBTABS)[number]

function InvTab() {
    const { t } = useTranslation()
    const [activeSubTab, selectSubTab] = useSubTab<SubtabType>('weapon')

    // Get filtered items for active category
    const items = useInventoryFilter(activeSubTab)

    return (
        <section className="tabContent">
            {/* Sub-tab Navigation - EXACT copy of original */}
            <nav>
                {SUBTABS.map(subtab => (
                    <button
                        key={subtab}
                        className={`subTab-button ${activeSubTab === subtab ? 'active' : ''}`}
                        onClick={() => selectSubTab(subtab)}
                    >
                        {t(subtab).toUpperCase()}
                    </button>
                ))}
            </nav>

            {activeSubTab === 'apparel' && (
                <>
                    <EquippedApparel />
                    <ActiveEffectsDisplay />
                </>
            )}
            <InventoryList items={items} typeFilter={activeSubTab} />
        </section>
    );
}

export default InvTab
