import type { FeatRollAction } from '@/features/character/feats/types.ts';

/** Damage popup buttons that come from the weapon's qualities rather than from feats. */
export const ITEM_ROLL_ACTIONS: readonly FeatRollAction[] = [
    {
        // Ripper curved blade, hooked pipe wrench, extra claw on the Deathclaw gauntlet
        id: 'qualitySpecialDisarm',
        isApplicable: (_, item) => item.QUALITIES.includes('qualitySpecialDisarm'),
        cost: { ap: 2 },
        getContent: t => t('confirmDisarm'),
    },
];
