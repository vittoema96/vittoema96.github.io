import { getModifiedItemData } from '@/features/character/calculations/equipment.ts';
import { isType, getItemDefinition } from '@/features/item/utils.ts';
import { RawCharacter, Encumbrance } from '@/features/character/model/types.ts';
import { mod as modData } from '@/data/index.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import { isCarriedByFrame, isFrameWorn } from '@/features/item/powerArmor.ts';
import { getSpecialInUse } from '@/features/character/calculations/special.ts';

import type { SpecialMap } from '@/features/character/model/special.ts';
import { PerkId } from '@/features/character/feats/perks.ts';
import { TraitId } from '@/features/character/feats/traits.ts';
import {
    applyMaxWeightModifiers,
    getFixedMaxWeight,
    getItemWeightMultiplier,
    getMaxWeightOverride,
} from '@/features/character/feats/rules.ts';

/** Carry weight before origin, perk and trait rules. */
export function getBaseMaxWeight(strength: number): number {
    return 75 + strength * 5;
}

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
    // SPECIAL with implants and the worn Power Armor's STR
    special: SpecialMap = getSpecialInUse(raw),
) {
    // A carry weight fixed by the origin (robots) ignores every perk and trait weight rule
    const fixedWeight = getFixedMaxWeight(origin);
    let maxWeight =
        fixedWeight ??
        applyMaxWeightModifiers(
            getMaxWeightOverride(special, perks, traits, origin) ??
                getBaseMaxWeight(special.strength),
            special,
            perks,
            traits,
            origin,
        );

    // Add carry weight bonuses from equipped items with mods. Robot body parts share one plating
    // (each part holds a copy, see setRobotPlating): its carry weight counts once, not per part.
    const countedPlatings = new Set<string>();
    raw.items.forEach(item => {
        if (!item.equipped) {
            return;
        }
        const mods = item.mods.filter(modId => {
            if (modData[modId]?.CATEGORY !== 'modSlotRobotPlating') {
                return true;
            }
            const first = !countedPlatings.has(modId);
            countedPlatings.add(modId);
            return first;
        });
        const itemData = getModifiedItemData({ ...item, mods }, perks);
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
    // A carry weight fixed by the origin (robots) also ignores perk and trait weight multipliers
    const isWeightFixed = getFixedMaxWeight(origin) !== undefined;
    const weightPerks = isWeightFixed ? [] : perks;
    const weightTraits = isWeightFixed ? [] : traits;
    const frameWorn = isFrameWorn(raw.items);
    let total = 0;
    total += raw.items.reduce((total, item) => {
        // The worn Power Armor carries itself
        if (isCarriedByFrame(item, frameWorn)) {
            return total;
        }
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
