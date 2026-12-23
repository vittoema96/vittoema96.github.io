import { SECURITRON_PARTS } from '@/features/item/types.ts';
import { DEFAULT_ORIGIN } from './defaultOrigin.ts';
import type { Origin } from './types.ts';

const originSecuritron: Origin = {
    ...DEFAULT_ORIGIN,
    id: 'securitron' as const,
    bodyParts: SECURITRON_PARTS,
    isRobot: true,
    needsSpecializedArmor: true,
    needsSpecializedWeapons: true,
    // TODO add a dedicated Securitron SVG.
};

export default originSecuritron;
