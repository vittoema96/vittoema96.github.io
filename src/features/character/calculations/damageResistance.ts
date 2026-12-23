import { getModifiedItemData } from '@/features/character/calculations/equipment.ts';
import { CharacterItem } from '@/features/character/model/types.ts';
import { DamageResistanceMap, GenericBodyPart } from '@/features/item/types.ts';
import { isType } from '@/features/item/utils.ts';
import { mapItemLocations } from '@/features/item/apparel.ts';
import { getArmorPieceStatus, isFrameWorn, isPowerArmorPiece } from '@/features/item/powerArmor.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import { getLocationDRBonus, hasRadiationImmunity } from '@/features/character/feats/rules.ts';
import { PerkId } from '@/features/character/feats/perks.ts';
import { SpecialMap } from '@/features/character/model/special.ts';
import { TraitId } from '@/features/character/feats/traits.ts';
import type { ImplantId } from '@/features/character/model/implants.ts';
import { getImplantDamageResistance } from '@/features/character/implants.ts';

export function calculateDamageResistances(
    special: SpecialMap,
    items: CharacterItem[],
    origin: Origin,
    perks: PerkId[],
    traits: TraitId[],
    isEncumbered = false,
    implants: readonly ImplantId[] = [],
) {
    // Init bodyParts with values = 0
    const locationsDR = Object.fromEntries(
        Array.from(origin.bodyParts, location => [
            location,
            { physical: 0, energy: 0, radiation: 0 },
        ]),
    ) as Record<GenericBodyPart, DamageResistanceMap>;

    // A Power Armor piece mounted on the worn frame replaces the wearer's DR on its locations
    // while it is intact; once damaged, hits strike the wearer (Corebook p.140, Ablative
    // Resilience). Frameless pieces (NCR Salvaged) are plain armor.
    const frameWorn = isFrameWorn(items);
    const armorPieceDR: Partial<Record<GenericBodyPart, DamageResistanceMap>> = {};

    // Calculate DR from equipped items only (with mods applied)
    // Use MAX value between under and over layers for each damage type
    items.forEach(item => {
        // Only count equipped items
        if (!item.equipped) {
            return;
        }

        const itemData = getModifiedItemData(item, perks);
        // Robot parts only apply to origins that explicitly support them.
        if (!itemData || (itemData?.CATEGORY === 'robotPart' && !origin.isRobot)) {
            return;
        }
        if (!isType(itemData, 'apparel')) {
            return;
        }

        // Get locations this item covers
        const locations = mapItemLocations(itemData.LOCATIONS_COVERED, item.side);

        if (frameWorn && isPowerArmorPiece(itemData)) {
            if (!getArmorPieceStatus(item)?.broken) {
                for (const location of locations) {
                    armorPieceDR[location] = {
                        physical: itemData.PHYSICAL_RES,
                        energy: itemData.ENERGY_RES,
                        radiation: itemData.RADIATION_RES,
                    };
                }
            }
            return;
        }

        // Use MAX between current DR and item DR for each damage type
        locations.forEach(location => {
            if (locationsDR[location]) {
                locationsDR[location].physical = Math.max(
                    locationsDR[location].physical,
                    itemData.PHYSICAL_RES,
                );
                locationsDR[location].energy = Math.max(
                    locationsDR[location].energy,
                    itemData.ENERGY_RES,
                );
                locationsDR[location].radiation = Math.max(
                    locationsDR[location].radiation,
                    itemData.RADIATION_RES,
                );
            }
        });
    });

    for (const [location, dr] of Object.entries(armorPieceDR)) {
        if (locationsDR[location as GenericBodyPart]) {
            locationsDR[location as GenericBodyPart] = { ...dr };
        }
    }

    const drBonus = getLocationDRBonus(special, items, perks, traits, origin, { isEncumbered });
    const implantDR = getImplantDamageResistance(implants);
    Object.values(locationsDR).forEach(dr => {
        dr.physical += drBonus.physical + implantDR;
        dr.energy += drBonus.energy + implantDR;
        dr.radiation += drBonus.radiation;
    });

    // Mr Handy and Ghoul have infinite radiation resistance
    if (hasRadiationImmunity(perks, traits, origin)) {
        origin.bodyParts.forEach(location => {
            locationsDR[location].radiation = Infinity;
        });
    }

    return locationsDR;
}
