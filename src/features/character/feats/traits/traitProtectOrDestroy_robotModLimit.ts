import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitProtectOrDestroy_robotModLimit: TraitImplementation = {
    id: 'traitProtectOrDestroy_robotModLimit',
    getMaxRobotModules: () => 2,
};

export default traitProtectOrDestroy_robotModLimit;
