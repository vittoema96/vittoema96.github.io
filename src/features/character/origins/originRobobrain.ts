import { DEFAULT_ORIGIN } from './defaultOrigin.ts';
import type { Origin } from './types.ts';

const originRobobrain: Origin = {
    ...DEFAULT_ORIGIN,
    id: 'robobrain' as const,
    /** One weapon per arm */
    numberOfTraits: 2,
    isRobot: true,
    needsSpecializedArmor: true,
    needsSpecializedWeapons: true,
    // TODO add a dedicated Robobrain SVG.
};

export default originRobobrain;
