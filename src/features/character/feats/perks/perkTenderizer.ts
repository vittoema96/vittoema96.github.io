import type { PerkImplementation } from '@/features/character/feats/types.ts';

// Allies' attacks on the same enemy get the bonus too: they add it by hand.
/** 1 AP makes an enemy vulnerable (damage popup); attacks against it get +1 CD per rank. */
const perkTenderizer: PerkImplementation = {
    id: 'perkTenderizer',
    getRollConditions: (_ctx, { itemData }) => (itemData ? [{ id: 'targetVulnerable' }] : []),
    getDamageRatingBonus: ({ rank }, _character, _item, _itemData, _isSneakAttack, conditions) =>
        conditions?.includes('targetVulnerable') ? rank : 0,
    getRollActions: ({ rank }) => [
        {
            id: 'perkTenderizer',
            // Melee or ranged hit: any weapon
            isApplicable: () => true,
            cost: { ap: 1 },
            getContent: t => t('confirmTenderizer', { cd: rank }),
        },
    ],
};

export default perkTenderizer;
