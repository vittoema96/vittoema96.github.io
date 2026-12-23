import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmLaserClaw: TraitImplementation = {
    id: 'traitRobotArmLaserClaw',
    getGrantedItems: () => [
        { id: 'weaponRobotClaw', quantity: 1, equipped: false, mods: [] },
        { id: 'weaponLaserGun', quantity: 1, equipped: false, mods: ['modRobotBuiltIn'] },
    ],
};

export default traitRobotArmLaserClaw;
