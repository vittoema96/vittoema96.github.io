import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmSledgehammer: TraitImplementation = {
    id: 'traitRobotArmSledgehammer',
    getGrantedItems: () => [
        { id: 'weaponSledgehammer', quantity: 1, equipped: false, mods: ['modRobotBuiltIn'] },
    ],
};

export default traitRobotArmSledgehammer;
