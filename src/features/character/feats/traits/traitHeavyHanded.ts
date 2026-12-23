import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitHeavyHanded: TraitImplementation = {
    id: 'traitHeavyHanded',
    getMeleeDamageBonus: () => 1,
    getRollComplicationModifiers: (_ctx, _character, context) => {
        const isCloseCombat = ['meleeWeapons', 'unarmed'].includes(
            context.itemData?.CATEGORY ?? context.skillId ?? '',
        );
        if (isCloseCombat) {
            // "On a 19 or 20" is a complication range one step wider: it adds up with the others
            return { thresholdDelta: -1 };
        }
        return {};
    },
};

export default traitHeavyHanded;
