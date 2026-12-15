import type { TraitImplementation } from '@/features/character/feats/types.ts';

export const traitGrunt: TraitImplementation = {
    id: 'traitGrunt',
    getDamageRatingBonus: (_ctx, _character, _item, itemData) => {
        const gruntTags = [
            'submachineGun',
            'combatRifle',
            'assaultRifle',
            'fragGrenade',
            'combatKnife',
        ];

        return gruntTags.some(tag => itemData.TAGS.includes(tag)) ? 1 : 0;
    },
    getRollComplicationModifiers: (_ctx, _character, context) => {
        if (['energyWeapons', 'bigGuns'].includes(context.itemData?.CATEGORY ?? '')) {
            return { thresholdDelta: -2 };
        }
        return {};
    },
};

export default traitGrunt;
