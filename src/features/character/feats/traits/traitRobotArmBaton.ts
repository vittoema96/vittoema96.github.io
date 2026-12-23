import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmBaton: TraitImplementation = {
    id: 'traitRobotArmBaton',
    getGrantedItems: () => [
        { id: 'weaponBaton', quantity: 1, equipped: false, mods: ['modRobotBuiltIn'] },
    ],
};

export default traitRobotArmBaton;
