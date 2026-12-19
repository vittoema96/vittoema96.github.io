import type { CharacterItem, RawCharacter } from '@/features/character/model/types.ts';
import { getFeatSelection } from '@/features/character/feats/featSelection.ts';
import { assignUids, withoutUid } from '@/features/character/save/itemUid.ts';
import { applyHpPolicy } from '@/features/character/calculations/hp.ts';
import { isType, getItemDefinition } from '@/features/item/utils.ts';
import { getGrantedItems } from '@/features/character/feats/rules.ts';
import type { FeatSelection } from '@/features/character/feats/types.ts';
import { canEquipApparel } from '@/features/character/calculations/equipment.ts';
import { canMountPowerArmorPiece, isFrameWorn } from '@/features/item/powerArmor.ts';
import { getEffectiveSpecial } from '@/features/character/implants.ts';

/**
 * The single normalization pipeline, shared by load, import and update:
 * 1. equipment  robot parts, wearable apparel and feat grants (reconcileItems);
 * 2. stacks     equipped entries hold quantity 1; identical unequipped entries merge (after
 *               equipment, so apparel it unequips merges at once);
 * 3. identity   every item and custom item has a unique session uid;
 * 4. hp         only for updates (`prev` given): max HP up -> current HP + delta, down -> clamp.
 *               `explicitHp` means the update set `currentHp` itself (even to undefined).
 *
 * Idempotent: normalize(normalize(x)) equals normalize(x). One exception: several unequipped
 * copies of an intrinsic robot part in one stack (not producible from the UI) settle over two
 * passes, because equipped entries hold one item each.
 */
export function normalize(
    save: RawCharacter,
    { prev, explicitHp = false }: { prev?: RawCharacter; explicitHp?: boolean } = {},
): RawCharacter {
    const selection = getFeatSelection(save);
    const items = assignUids(
        normalizeStacks(
            reconcileItems(
                save.items,
                selection,
                getEffectiveSpecial(save.special, save.implants).strength,
            ),
        ),
    ).map(item => ({
        ...item,
        equipped: item.equipped ?? false,
    }));
    const normalized: RawCharacter = { ...save, items, customItems: assignUids(save.customItems) };
    if (prev) {
        normalized.currentHp = applyHpPolicy(
            prev,
            getFeatSelection(prev),
            normalized,
            selection,
            explicitHp,
        );
    }
    return normalized;
}

/** Equipped stacks are split to quantity 1; identical unequipped stacks merge (first uid kept). */
export function normalizeStacks(items: CharacterItem[]): CharacterItem[] {
    const unrolled: CharacterItem[] = items.flatMap(item => {
        if (!item.equipped || item.quantity <= 1) {
            return [item];
        }
        return [
            { ...item, quantity: 1 },
            { ...withoutUid(item), quantity: item.quantity - 1, equipped: false, side: undefined },
        ];
    });

    const unequipped = new Map<string, CharacterItem>();
    const result: CharacterItem[] = [];
    for (const item of unrolled) {
        if (item.equipped) {
            result.push(item);
            continue;
        }
        // Custom weapons, apparel and aid share one id: their definition tells them apart, so two
        // custom items with the same name but different stats never merge
        const key = JSON.stringify([
            item.id,
            item.customName ?? '',
            item.mods.toSorted(),
            item.grantedBy ?? '',
            item.definition ?? null,
            // A damaged Power Armor piece never merges with an intact one
            item.armorDamage ?? 0,
            item.armorBroken ?? false,
        ]);
        const existing = unequipped.get(key);
        if (existing) {
            existing.quantity += item.quantity;
        } else {
            const copy = { ...item };
            unequipped.set(key, copy);
            result.push(copy);
        }
    }
    return result;
}

/** The item without its `side` key (an absent key, not an undefined value). */
function withoutSide(item: CharacterItem): CharacterItem {
    const copy = { ...item };
    delete copy.side;
    return copy;
}

/**
 * Equipment rules on saved items (normalize step 2):
 * - intrinsic robot parts of the current origin are equipped (and created when missing);
 * - equipped apparel the selection cannot wear is unequipped, keeping its configuration; so are
 *   Power Armor pieces without a worn frame (`strength`: for sets worn without one);
 * - grants of active feats are added when missing. Hidden grants and foreign robot parts stay
 *   in the save unchanged.
 */
export function reconcileItems(
    items: CharacterItem[],
    selection: FeatSelection,
    strength = 0,
): CharacterItem[] {
    const { origin } = selection;
    const frameWorn = isFrameWorn(items);
    const intrinsicPartIds = new Set<string>(origin?.isRobot ? origin.bodyParts : []);
    const result = items.map(item => {
        const data = getItemDefinition(item);
        if (isType(data, 'apparel') && data.CATEGORY === 'robotPart') {
            return intrinsicPartIds.has(item.id) && !item.equipped
                ? { ...item, equipped: true }
                : item;
        }
        if (
            item.equipped &&
            isType(data, 'apparel') &&
            (!canEquipApparel(data, selection) ||
                !canMountPowerArmorPiece(data, frameWorn, strength))
        ) {
            // As unequipItem: a piece taken off has no side
            return { ...withoutSide(item), equipped: false };
        }
        // A side is only meaningful while worn (older saves kept it on unmounted pieces)
        return !item.equipped && item.side !== undefined ? withoutSide(item) : item;
    });

    for (const grant of getGrantedItems(selection)) {
        if (!result.some(item => item.id === grant.id && item.grantedBy === grant.grantedBy)) {
            result.push({ ...grant });
        }
    }

    for (const id of intrinsicPartIds) {
        if (!result.some(item => item.id === id)) {
            result.push({ id, quantity: 1, equipped: true, mods: ['modRobotStandardPlating'] });
        }
    }
    return result;
}
