import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitRobotArmConstructionClaws: TraitImplementation = {
    id: 'traitRobotArmConstructionClaws',
    getGrantedItems: () => [
        { id: 'weaponConstructionClaw', quantity: 1, equipped: false, mods: [] },
    ],
};

export default traitRobotArmConstructionClaws;
