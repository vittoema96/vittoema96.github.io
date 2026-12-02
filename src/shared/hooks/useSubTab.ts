import { useState } from 'react';
import { SoundManager } from '@/services/SoundManager.ts';

/** Active subtab state; selecting a different subtab plays the subtab sound. */
export function useSubTab<T extends string>(initial: T) {
    const [activeSubTab, setActiveSubTab] = useState<T>(initial);

    const selectSubTab = (subTab: T) => {
        if (subTab !== activeSubTab) {
            SoundManager.play('subtab');
        }
        setActiveSubTab(subTab);
    };

    return [activeSubTab, selectSubTab] as const;
}
