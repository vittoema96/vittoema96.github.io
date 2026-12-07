import type { CharacterItem } from '@/features/character/model/types.ts';
import type { GenericBodyPart } from '@/features/item/types.ts';
import type { ApparelCategory, ApparelLayer } from '@/features/item/types.ts';
import type { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import { capitalize } from '@/shared/utils/strings.ts';

import { isType, getItemDefinition } from '@/features/item/utils.ts';

/**
 * Body location utilities
 * Centralized logic for mapping and handling body part locations
 */


const getLocations = (bodyPart: GenericBodyPart | 'arm' | 'arms' | 'leg' | 'legs', side?: string) => {
    if(['arm', 'arms', 'leg', 'legs'].includes(bodyPart)) {
        const part = capitalize(bodyPart.substring(0, 3))
        const leftPart = `left${part}` as 'leftArm' | 'leftLeg';
        const rightPart = `right${part}` as 'rightArm' | 'rightLeg';
        if(side === 'left') {return [leftPart];}
        if(side === 'right') {return [rightPart];}
        return [leftPart, rightPart]
    }
    return [bodyPart as GenericBodyPart]
}

/**
 * Map item location strings to specific body parts
 */
export const mapItemLocations = (locationsCovered: (GenericBodyPart | 'arm' | 'arms' | 'leg' | 'legs')[], side?: string): GenericBodyPart[] => {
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
    const itemData1 = getItemDefinition(item1)
    const itemData2 = getItemDefinition(item2)
    if(!isType(itemData1, 'apparel') || !isType(itemData2, 'apparel')) {
        return false
    }

    // Only one backpack can be worn at a time
    if(itemData1.CATEGORY === 'backpack' && itemData2.CATEGORY === 'backpack') {
        return true
    }

    // Has location conflict
    const locations1 = mapItemLocations(itemData1.LOCATIONS_COVERED, item1.side);
    const locations2 = mapItemLocations(itemData2.LOCATIONS_COVERED, item2.side);
    const hasLocationOverlap = locations1.some(loc => locations2.includes(loc));
    if(!hasLocationOverlap) { return false }

    // Has layer conflict
    const layer1 = getApparelLayer(itemData1);
    const layer2 = getApparelLayer(itemData2);
    return layer1 === 'both' || layer2 === 'both' || layer1 === layer2;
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
        case 'powerArmor': // TODO check this
            return 'both';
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
            return 'over';
    }
};

