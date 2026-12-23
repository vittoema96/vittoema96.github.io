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

/** The manuals that hold origins, in the order the origin selector lists them. */
export const ORIGIN_BOOKS = [
    'bookCorebook',
    'bookSettlers',
    'bookWanderers',
    'bookRoyalFlush',
    'bookNewVegas',
] as const;

export const ORIGIN_BOOK: Readonly<Record<DefinedOriginId, (typeof ORIGIN_BOOKS)[number]>> = {
    vaultDweller: 'bookCorebook',
    ghoul: 'bookCorebook',
    survivor: 'bookCorebook',
    mrHandy: 'bookCorebook',
    brotherhoodInitiate: 'bookCorebook',
    superMutant: 'bookCorebook',
    minutemen: 'bookSettlers',
    ncr: 'bookSettlers',
    protectron: 'bookSettlers',
    robobrain: 'bookSettlers',
    securitron: 'bookSettlers',
    synth: 'bookSettlers',
    assaultron: 'bookWanderers',
    brotherhoodOutcast: 'bookWanderers',
    childOfAtom: 'bookWanderers',
    nightkin: 'bookWanderers',
    tribal: 'bookWanderers',
    enclaveRemnant: 'bookRoyalFlush',
    followerOfTheApocalypse: 'bookRoyalFlush',
    viperInitiate: 'bookRoyalFlush',
    courier: 'bookNewVegas',
    threeFamilies: 'bookNewVegas',
};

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
