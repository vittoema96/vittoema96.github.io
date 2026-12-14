import { SoundManager } from '@/services/SoundManager.ts';

// TODO this should be calculated dynamically
export type TabType = 'companion' | 'stat' | 'inv' | 'data' | 'map' | 'settings';
/** Tabs of the Overseer terminal. */
export type OverseerTabType = 'party' | 'combat' | 'loot' | 'map' | 'settings';

interface TabButtonProps {
    tabType: TabType | OverseerTabType;
    active: boolean;
    onClick: () => void;
    /** Dot on the button: points to assign (warning) or overspent (failure) */
    alert?: 'warning' | 'failure' | undefined;
}

/**
 * Reusable tab button component
 */
function TabButton({ tabType, active, onClick, alert }: Readonly<TabButtonProps>) {
    const isSettings = tabType === 'settings';
    const isCompanion = tabType === 'companion';
    const isMiniTab = isSettings || isCompanion;

    return (
        <button
            className={`tab-button ${isMiniTab ? 'mini' : ''} ${active ? 'active' : ''}`}
            onClick={() => {
                if (!active) {
                    SoundManager.play('tab');
                }
                onClick();
            }}
        >
            {isSettings && <i className="fas fa-gear" />}
            {isCompanion && <i className="fas fa-user" />}
            {!isMiniTab && tabType.toUpperCase()}
            {alert && <span className={`tab-button__alert tab-button__alert--${alert}`} />}
        </button>
    );
}

export default TabButton;
