import { DEFAULT_ORIGIN } from './defaultOrigin.ts';
import type { Origin } from './types.ts';

const originAssaultron: Origin = {
    ...DEFAULT_ORIGIN,
    id: 'assaultron' as const,
    /** One weapon per arm */
    numberOfTraits: 2,
    isRobot: true,
    needsSpecializedArmor: true,
    needsSpecializedWeapons: true,
};

export default originAssaultron;
