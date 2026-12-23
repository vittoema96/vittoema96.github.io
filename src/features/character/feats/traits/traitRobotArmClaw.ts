import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmClaw: TraitImplementation = {
    id: 'traitRobotArmClaw',
    getGrantedItems: () => [{ id: 'weaponRobotClaw', quantity: 1, equipped: false, mods: [] }],
};

export default traitRobotArmClaw;
