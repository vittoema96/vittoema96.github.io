import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmAxe: TraitImplementation = {
    id: 'traitRobotArmAxe',
    getGrantedItems: () => [
        { id: 'weaponAxe', quantity: 1, equipped: false, mods: ['modRobotBuiltIn'] },
    ],
};

export default traitRobotArmAxe;
