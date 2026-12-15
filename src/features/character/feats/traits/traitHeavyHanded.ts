import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitHeavyHanded: TraitImplementation = {
    id: 'traitHeavyHanded',
    getMeleeDamageBonus: () => 1,
    getRollComplicationModifiers: (_ctx, _character, context) => {
        const isCloseCombat = ['meleeWeapons', 'unarmed'].includes(
            context.itemData?.CATEGORY ?? context.skillId ?? '',
        );
        if (isCloseCombat) {
            return { additionalThresholds: [19] };
        }
        return {};
    },
};

export default traitHeavyHanded;
