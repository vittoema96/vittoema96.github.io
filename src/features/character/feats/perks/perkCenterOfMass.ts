import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

const perkCenterOfMass: PerkImplementation = {
    id: 'perkCenterOfMass',
    // TODO: Resolve "Torso or equivalent" against target-specific hit-location
    //       tables; the current toggle only supports the standard torso.
    getFreeRerolls: (_ctx, _character, itemData, roll) => {
        return itemData && !isCloseCombat(itemData.CATEGORY) && roll?.hitLocation === 'torso'
            ? 1
            : 0;
    },
    getRollToggleables: (_ctx, _character, itemData) => {
        return !isCloseCombat(itemData.CATEGORY) ? { hitLocation: ['torso'] } : {};
    },
};

export default perkCenterOfMass;
