import type { PerkImplementation } from '@/features/character/feats/types.ts';

const perkIncisor: PerkImplementation = {
    id: 'perkIncisor',
    getWeaponItemEffects: ({ rank }, itemData) => {
        if (itemData.CATEGORY !== 'meleeWeapons') {
            return [];
        }

        return [`effectAdd:effectPiercing:${Math.min(rank, 2)}`];
    },
};

export default perkIncisor;
