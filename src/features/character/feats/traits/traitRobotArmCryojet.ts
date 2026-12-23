import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmCryojet: TraitImplementation = {
    id: 'traitRobotArmCryojet',
    getGrantedItems: () => [
        { id: 'weaponCryojet', quantity: 1, equipped: false, mods: ['modRobotBuiltIn'] },
    ],
};

export default traitRobotArmCryojet;
