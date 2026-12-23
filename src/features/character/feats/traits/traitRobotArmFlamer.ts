import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmFlamer: TraitImplementation = {
    id: 'traitRobotArmFlamer',
    getGrantedItems: () => [
        { id: 'weaponFlamer', quantity: 1, equipped: false, mods: ['modRobotBuiltIn'] },
    ],
};

export default traitRobotArmFlamer;
