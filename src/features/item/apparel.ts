import type { CharacterItem } from '@/features/character/model/types.ts';
import type { GenericBodyPart } from '@/features/item/types.ts';
import { ApparelCategory } from '@/features/item/types.ts';
import { allItems } from '@/data';
import { capitalize } from '@/shared/utils/strings.ts';

import { isType } from '@/features/item/utils.ts';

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
    const itemData1 = allItems[item1.id]
    const itemData2 = allItems[item2.id]
    if(!isType(itemData1, 'apparel') || !isType(itemData2, 'apparel')) {
        return false
    }

    // Has location conflict
    const locations1 = mapItemLocations(itemData1.LOCATIONS_COVERED, item1.side);
    const locations2 = mapItemLocations(itemData2.LOCATIONS_COVERED, item2.side);
    const hasLocationOverlap = locations1.some(loc => locations2.includes(loc));
    if(!hasLocationOverlap) { return false }

    // Has layer conflict
    const layer1 = getItemLayer(itemData1.CATEGORY);
    const layer2 = getItemLayer(itemData2.CATEGORY);
    return layer1 === 'both' || layer2 === 'both' || layer1 === layer2;
}


type ItemLayer = 'under' | 'over' | 'both';
const getItemLayer = (itemCategory: ApparelCategory): ItemLayer => {
    switch (itemCategory) {
        case 'clothing':
            return 'under';
        case 'outfit':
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

