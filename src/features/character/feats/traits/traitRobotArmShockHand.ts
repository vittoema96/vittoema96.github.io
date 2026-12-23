import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmShockHand: TraitImplementation = {
    id: 'traitRobotArmShockHand',
    getGrantedItems: () => [{ id: 'weaponShockHand', quantity: 1, equipped: false, mods: [] }],
};

export default traitRobotArmShockHand;
