import { getModifiedItemData } from '@/features/character/calculations/equipment.ts';
import { isType, getItemDefinition } from '@/features/item/utils.ts';
import { RawCharacter, Encumbrance } from '@/features/character/model/types.ts';
import { traits as traitData } from '@/data';
import type { Origin } from '@/features/character/origins/types';
import { getEffectiveSpecial } from '@/features/character/implants.ts';

import { PerkId } from '@/features/character/feats/perks.ts';
import { TraitId } from '@/features/character/feats/traits.ts';
import {
    applyMaxWeightModifiers,
    getItemWeightMultiplier,
    getMaxWeightOverride,
} from '@/features/character/feats/rules';

export function calculateEncumbrance(currentWeight: number, maxWeight: number): Encumbrance | null {
    if (currentWeight <= maxWeight) {
        return null;
    }

    if (maxWeight > 0 && currentWeight >= maxWeight * 2) {
        return {
            difficultyPenalty: 0,
            initiativePenalty: 0,
            cannotMove: true,
            strengthAgilityTestsFail: true,
        };
    }

    const excessWeight = currentWeight - maxWeight;
    const penalty = 1 + Math.floor(excessWeight / 25);
    return {
        difficultyPenalty: penalty,
        initiativePenalty: penalty,
        cannotMove: false,
        strengthAgilityTestsFail: false,
    };
}

export function calculateMaxWeight(
    raw: RawCharacter,
    origin: Origin,
    perks: PerkId[],
    traits: TraitId[],
) {
    // SPECIAL with implants
    const special = getEffectiveSpecial(raw.special, raw.implants);
    const weightPerks = origin.allowsPerkAndTraitWeightModifiers ? perks : [];
    const weightTraits = origin.allowsPerkAndTraitWeightModifiers ? traits : [];
    const fixedTraits = Object.values(traitData)
        .filter(trait => trait.FIXED && trait.ORIGINS.includes(origin.id))
        .map(trait => trait.ID);
    const overrideTraits = origin.allowsPerkAndTraitWeightModifiers ? traits : fixedTraits;
    const baseWeight =
        getMaxWeightOverride(special, weightPerks, overrideTraits, origin) ??
        origin.getMaxWeightBase(special.strength);
    let maxWeight = applyMaxWeightModifiers(baseWeight, special, weightPerks, weightTraits, origin);

    // Add carry weight bonuses from equipped items with mods
    raw.items.forEach(item => {
        if (!item.equipped) {
            return;
        }
        const itemData = getModifiedItemData(item, perks);
        if (isType(itemData, 'apparel')) {
            maxWeight += itemData.CARRY_WEIGHT_BONUS ?? 0;
            maxWeight += (itemData.CARRY_WEIGHT_STRENGTH_BONUS ?? 0) * special.strength;
        }
    });
    return maxWeight;
}

export function calculateCurrentWeight(
    raw: RawCharacter,
    origin: Origin,
    perks: PerkId[],
    traits: TraitId[],
) {
    const weightPerks = origin.allowsPerkAndTraitWeightModifiers ? perks : [];
    const weightTraits = origin.allowsPerkAndTraitWeightModifiers ? traits : [];
    let total = 0;
    total += raw.items.reduce((total, item) => {
        // Aid, ammo and other items have no modded data: they weigh what their definition says
        const itemData = getModifiedItemData(item, perks) ?? getItemDefinition(item);
        const weight = Number(itemData?.WEIGHT) || 0;
        const multiplier = itemData
            ? getItemWeightMultiplier(itemData, weightPerks, weightTraits, origin, item.equipped)
            : 1;
        return total + weight * multiplier * item.quantity;
    }, 0);
    total += raw.customItems.reduce((total, item) => {
        // Custom items cannot be equipped
        const multiplier = getItemWeightMultiplier(item, weightPerks, weightTraits, origin);
        return total + item.WEIGHT * multiplier * item.quantity;
    }, 0);
    return total;
}
