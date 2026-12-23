import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

/** Ranged attack at the Torso: the location costs no difficulty, and 1d20 may be re-rolled. */
const perkCenterOfMass: PerkImplementation = {
    id: 'perkCenterOfMass',
    // TODO: Resolve "Torso or equivalent" against target-specific hit-location
    //       tables; the current picker only supports the standard torso.
    getFreeRerolls: (_ctx, _character, itemData, roll) =>
        itemData && !isCloseCombat(itemData.CATEGORY) && roll?.hitLocation === 'torso' ? 1 : 0,
    ignoresHitLocationDifficulty: (_ctx, itemData, { hitLocation }) =>
        !isCloseCombat(itemData.CATEGORY) && hitLocation === 'torso',
};

export default perkCenterOfMass;
