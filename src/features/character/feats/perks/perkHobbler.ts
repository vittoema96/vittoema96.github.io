import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** Choosing the Legs as hit location costs no difficulty, with any attack. */
const perkHobbler: PerkImplementation = {
    id: 'perkHobbler',
    ignoresHitLocationDifficulty: (_ctx, _itemData, { hitLocation }) =>
        hitLocation === 'leftLeg' || hitLocation === 'rightLeg',
};

export default perkHobbler;
