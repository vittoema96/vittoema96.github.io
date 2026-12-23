import type { PerkImplementation } from '@/features/character/feats/types.ts';

/** Aim at a target within Close range: the next attack gains Piercing 1, or +1 to its Piercing. */
const perkAwareness: PerkImplementation = {
    id: 'perkAwareness',
    getRollConditions: (_ctx, { itemData }) =>
        itemData ? [{ id: 'aimedCloseRange', requiresAim: true }] : [],
    getWeaponEffects: (_ctx, _character, _itemData, attack) =>
        attack.isAiming && attack.conditions.includes('aimedCloseRange')
            ? ['effectPiercing:1']
            : [],
};

export default perkAwareness;
