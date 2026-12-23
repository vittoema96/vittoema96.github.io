import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmLaserGun: TraitImplementation = {
    id: 'traitRobotArmLaserGun',
    getGrantedItems: () => [
        { id: 'weaponLaserGun', quantity: 1, equipped: false, mods: ['modRobotBuiltIn'] },
    ],
};

export default traitRobotArmLaserGun;
