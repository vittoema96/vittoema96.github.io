import type { GenericBodyPart } from '@/features/item/types.ts';
import type { FeatImplementation, SpecialtySkillBonus } from '@/features/character/feats/types.ts';

export const ORIGIN_IDS = [
    'vaultDweller',
    'ghoul',
    'survivor',
    'mrHandy',
    'brotherhoodInitiate',
    'superMutant',
    'minutemen',
    'ncr',
    'protectron',
    'robobrain',
    'securitron',
    'synth',
    'assaultron',
    'brotherhoodOutcast',
    'childOfAtom',
    'nightkin',
    'tribal',
    'enclaveRemnant',
    'followerOfTheApocalypse',
    'viperInitiate',
    'courier',
    'threeFamilies',
] as const;

export type OriginId = (typeof ORIGIN_IDS)[number] | undefined;
export type DefinedOriginId = (typeof ORIGIN_IDS)[number];

export type OriginSpecialtySkillBonus = SpecialtySkillBonus;

/**
 * What the origin is: body, trait slots, equipment needs, picture. Its rules (immunities, limits,
 * carry weight, …) are hooks: on its fixed traits (`FIXED` in traits.csv) or on the origin itself.
 */
export interface Origin extends FeatImplementation {
    id: OriginId;
    bodyParts: ReadonlySet<GenericBodyPart>;
    numberOfTraits: number;
    isRobot: boolean;
    needsSpecializedArmor: boolean;
    needsSpecializedWeapons: boolean;
    characterSvg: string;
}
