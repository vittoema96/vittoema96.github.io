import type { CharacterItem } from '@/features/character/model/types.ts';
import type { GenericBodyPart } from '@/features/item/types.ts';
import type { ApparelCategory, ApparelLayer } from '@/features/item/types.ts';
import type { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import { capitalize } from '@/shared/utils/strings.ts';

import { isType, getItemDefinition } from '@/features/item/utils.ts';
import type { BaseItem, Item } from '@/features/item/types.ts';

// Apparel that is not armor: a rule that says "armor you wear" does not cover these. The Corebook
// lists clothing, outfits, armor pieces and headgear apart; the helmets of an armor set are in
// that set's category, not in headgear.
const NON_ARMOR_CATEGORIES: readonly string[] = [
    'clothing',
    'outfit',
    'headgear',
    'backpack',
    'powerArmor',
];

/**
 * True when the item is armor the character wears (Sturdy Frame, Ironclad).
 * Clothing, outfits, standalone headgear, backpacks and Power Armor never count.
 */
export function isWornArmor(
    itemData: Pick<BaseItem, 'TYPE' | 'CATEGORY'> | undefined,
    equipped: boolean | undefined,
): boolean {
    return (
        equipped === true &&
        itemData?.TYPE === 'apparel' &&
        !NON_ARMOR_CATEGORIES.includes(itemData.CATEGORY)
    );
}

/**
 * True when a legendary armor property fits the piece: armor or Power Armor (Wanderers p.104)
 * covering one of the property's locations. Armor covering several takes the property of any.
 */
export function fitsLegendaryArmor(
    itemData: Pick<ApparelItem, 'CATEGORY' | 'LOCATIONS_COVERED'>,
    propertyLocations: readonly string[],
): boolean {
    const isArmor =
        itemData.CATEGORY === 'powerArmor' || !NON_ARMOR_CATEGORIES.includes(itemData.CATEGORY);
    return (
        isArmor &&
        itemData.LOCATIONS_COVERED.some(location =>
            // Data writes both `arm` (one piece) and `arms` (a suit)
            propertyLocations.includes(location.replace(/^(arm|leg)s$/, '$1')),
        )
    );
}

/**
 * Body location utilities
 * Centralized logic for mapping and handling body part locations
 */

const getLocations = (
    bodyPart: GenericBodyPart | 'arm' | 'arms' | 'leg' | 'legs',
    side?: string,
) => {
    if (['arm', 'arms', 'leg', 'legs'].includes(bodyPart)) {
        const part = capitalize(bodyPart.substring(0, 3));
        const leftPart = `left${part}` as 'leftArm' | 'leftLeg';
        const rightPart = `right${part}` as 'rightArm' | 'rightLeg';
        if (side === 'left') {
            return [leftPart];
        }
        if (side === 'right') {
            return [rightPart];
        }
        return [leftPart, rightPart];
    }
    return [bodyPart as GenericBodyPart];
};

/**
 * Map item location strings to specific body parts
 */
export const mapItemLocations = (
    locationsCovered: (GenericBodyPart | 'arm' | 'arms' | 'leg' | 'legs')[],
    side?: string,
): GenericBodyPart[] => {
    const locations: GenericBodyPart[] = [];
    const locationsArray = Array.isArray(locationsCovered) ? locationsCovered : [locationsCovered];

    for (const location of locationsArray) {
        locations.push(...getLocations(location, side));
    }

    return locations;
};

/**
 * Check if two location arrays have any overlap
 */

export function hasApparelConflict(item1: CharacterItem, item2: CharacterItem) {
    const itemData1 = getItemDefinition(item1);
    const itemData2 = getItemDefinition(item2);
    if (!isType(itemData1, 'apparel') || !isType(itemData2, 'apparel')) {
        return false;
    }

    // Only one backpack can be worn at a time
    if (itemData1.CATEGORY === 'backpack' && itemData2.CATEGORY === 'backpack') {
        return true;
    }

    // A worn frame takes another frame's place, and leaves room only for its pieces and for
    // clothing worn under them (Corebook p.137)
    if (isFrame(itemData1) || isFrame(itemData2)) {
        return blocksPowerArmorFrame(itemData1) && blocksPowerArmorFrame(itemData2);
    }

    // Has location conflict
    const locations1 = mapItemLocations(itemData1.LOCATIONS_COVERED, item1.side);
    const locations2 = mapItemLocations(itemData2.LOCATIONS_COVERED, item2.side);
    const hasLocationOverlap = locations1.some(loc => locations2.includes(loc));
    if (!hasLocationOverlap) {
        return false;
    }

    // Has layer conflict
    const layer1 = getApparelLayer(itemData1);
    const layer2 = getApparelLayer(itemData2);
    return layer1 === 'both' || layer2 === 'both' || layer1 === layer2;
}

// Not a type guard, so that apparel stays apparel in the code that tests it
const isFrame = (data: ApparelItem): boolean =>
    data.CATEGORY === 'powerArmor' && data.ARMOR_SET === 'frame';

/** The frame the pieces are mounted on: Power Armor with ARMOR_SET `frame`. */
export function isPowerArmorFrame(data: Item | null | undefined): data is ApparelItem {
    return isType(data, 'apparel') && isFrame(data);
}

/** A Power Armor piece (helm, chest piece, arm, leg): Power Armor that is not the frame. */
export function isPowerArmorPiece(data: Item | null | undefined): data is ApparelItem {
    return isType(data, 'apparel') && data.CATEGORY === 'powerArmor' && data.ARMOR_SET !== 'frame';
}

/**
 * Apparel that cannot be worn together with a Power Armor frame: another frame, and anything
 * worn over the body (armor, outfits, headgear). Its own pieces, clothing worn under them and
 * backpacks (which cover no location) go with it.
 */
function blocksPowerArmorFrame(data: ApparelItem): boolean {
    if (isFrame(data)) {
        return true;
    }
    return (
        data.CATEGORY !== 'powerArmor' &&
        data.LOCATIONS_COVERED.length > 0 &&
        getApparelLayer(data) !== 'under'
    );
}

/** The layer of a piece: the one chosen for a custom piece, else the one of its category. */
export const getApparelLayer = (item: ApparelItem): ApparelLayer =>
    item.LAYER ?? getCategoryLayer(item.CATEGORY);

export const getCategoryLayer = (itemCategory: ApparelCategory): ApparelLayer => {
    switch (itemCategory) {
        case 'clothing':
            return 'under';
        case 'outfit':
        case 'backpack':
        case 'robotPart':
        case 'headgear':
            return 'both';
        // Clothing goes under Power Armor (the Brotherhood fatigues are its underarmor bodysuit);
        // armor, outfits and headgear do not. The frame covers no location.
        case 'powerArmor':
            return 'over';
        case 'armor':
        case 'raiderArmor':
        case 'leatherArmor':
        case 'metalArmor':
        case 'combatArmor':
        case 'syntheticArmor':
        case 'vaultTecSecurity':
        case 'scoutArmor':
        case 'marineArmor':
        case 'legionaryArmor':
        case 'woodArmor':
            return 'over';
    }
};
