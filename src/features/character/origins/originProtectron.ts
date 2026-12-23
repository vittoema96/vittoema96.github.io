import { DEFAULT_ORIGIN } from './defaultOrigin.ts';
import type { Origin } from './types.ts';

const originProtectron: Origin = {
    ...DEFAULT_ORIGIN,
    id: 'protectron' as const,
    /** One weapon per arm */
    numberOfTraits: 2,
    isRobot: true,
    needsSpecializedArmor: true,
    needsSpecializedWeapons: true,
    // TODO add a dedicated Protectron SVG.
};

export default originProtectron;
