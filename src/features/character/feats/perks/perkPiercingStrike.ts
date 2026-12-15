import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkPiercingStrike: PerkImplementation = {
    id: 'perkPiercingStrike',
    getWeaponItemEffects: (_, itemData) => {
        const isUnarmedOrBladed =
            itemData.CATEGORY === 'unarmed' ||
            (itemData.CATEGORY === 'meleeWeapons' && itemData.TAGS.includes('bladed'));

        return isUnarmedOrBladed ? ['effectAdd:effectPiercing:1'] : [];
    },
};

export default perkPiercingStrike;
