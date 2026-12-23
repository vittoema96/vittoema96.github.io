import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitDesignedForTheFrontline_claws: TraitImplementation = {
    id: 'traitDesignedForTheFrontline_claws',
    // The claws themselves are arm traits. The manual's 4 CD claws are the 3 CD robot claw with
    // this +1 already added
    getDamageRatingBonus: (_ctx, _character, _item, itemData) =>
        itemData.CATEGORY === 'unarmed' ? 1 : 0,
};

export default traitDesignedForTheFrontline_claws;
