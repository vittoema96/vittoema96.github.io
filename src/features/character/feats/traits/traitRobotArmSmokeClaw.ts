import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmSmokeClaw: TraitImplementation = {
    id: 'traitRobotArmSmokeClaw',
    getGrantedItems: () => [
        { id: 'weaponRobotClaw', quantity: 1, equipped: false, mods: [] },
        { id: 'weaponSmokeClaw', quantity: 1, equipped: false, mods: [] },
    ],
};

export default traitRobotArmSmokeClaw;
