import { getModifiedItemData } from '@/features/character/calculations/equipment.ts';
import { isType } from '@/features/item/utils.ts';
import { RawCharacter, Encumbrance } from '@/features/character/model/types.ts';
import { traits as traitData } from '@/data';
import type { Origin } from '@/features/character/origins/types';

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
    const weightPerks = origin.allowsPerkAndTraitWeightModifiers ? perks : [];
    const weightTraits = origin.allowsPerkAndTraitWeightModifiers ? traits : [];
    const fixedTraits = Object.values(traitData)
        .filter(trait => trait.FIXED && trait.ORIGINS.includes(origin.id))
        .map(trait => trait.ID);
    const overrideTraits = origin.allowsPerkAndTraitWeightModifiers ? traits : fixedTraits;
    const baseWeight =
        getMaxWeightOverride(raw.special, weightPerks, overrideTraits, origin) ??
        origin.getMaxWeightBase(raw.special.strength); // TODO raw.special? or character.special?
    let maxWeight = applyMaxWeightModifiers(
        baseWeight,
        raw.special,
        weightPerks,
        weightTraits,
        origin,
    );

    // Add carry weight bonuses from equipped items with mods
    raw.items.forEach(item => {
        if (!item.equipped) {
            switch (
                item.id // TODO not the best way to handle this (too much hardcoding)
            ) {
                case 'miscBackpackSmall':
                    maxWeight += 2.5 * raw.special.strength;
                    break; // TODO raw.special? or character.special?
                case 'miscBackpackLarge':
                    maxWeight += 5 * raw.special.strength;
                    break; // TODO raw.special? or character.special?
                default:
                    break;
            }
            return;
        }
        const itemData = getModifiedItemData(item, perks);
        if (isType(itemData, 'apparel')) {
            maxWeight += itemData.CARRY_WEIGHT_BONUS ?? 0;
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
        const itemData = getModifiedItemData(item, perks);
        const weight = Number(itemData?.WEIGHT) || 0;
        const multiplier = itemData
            ? getItemWeightMultiplier(itemData, weightPerks, weightTraits, origin)
            : 1;
        return total + weight * multiplier * item.quantity;
    }, 0);
    total += raw.customItems.reduce((total, item) => {
        const multiplier = getItemWeightMultiplier(item, weightPerks, weightTraits, origin);
        return total + item.WEIGHT * multiplier * item.quantity;
    }, 0);
    return total;
}
