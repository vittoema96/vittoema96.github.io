import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmRailwayRifle: TraitImplementation = {
    id: 'traitRobotArmRailwayRifle',
    getGrantedItems: () => [
        { id: 'weaponRailwayRifle', quantity: 1, equipped: false, mods: ['modRobotBuiltIn'] },
    ],
};

export default traitRobotArmRailwayRifle;
