import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmTeslaRifle: TraitImplementation = {
    id: 'traitRobotArmTeslaRifle',
    getGrantedItems: () => [
        {
            id: 'weaponTeslaRifleWanderers',
            quantity: 1,
            equipped: false,
            mods: ['modRobotBuiltIn'],
        },
    ],
};

export default traitRobotArmTeslaRifle;
