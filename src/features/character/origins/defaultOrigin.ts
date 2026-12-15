import { BODY_PARTS } from '@/features/item/types.ts';
import type { Origin } from './types.ts';

// TODO implement additional tag apparel on origins.
export const DEFAULT_ORIGIN: Origin = Object.freeze({
    id: undefined,
    bodyParts: Object.freeze(new Set(BODY_PARTS)),
    numberOfTraits: 0,
    isRobot: false,
    needsSpecializedArmor: false,
    needsSpecializedWeapons: false,
    characterSvg: 'vaultboy-open-arms',
});
