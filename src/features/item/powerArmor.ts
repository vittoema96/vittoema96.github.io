import type { CharacterItem } from '@/features/character/model/types.ts';
import type { GenericBodyPart, Item } from '@/features/item/types.ts';
import { getModdedItemData } from '@/features/item/effects.ts';
import { getItemDefinition, isType } from '@/features/item/utils.ts';
import { isPowerArmorFrame, isPowerArmorPiece, mapItemLocations } from '@/features/item/apparel.ts';

export { isPowerArmorFrame, isPowerArmorPiece };

/** A Power Armor piece mounted on the worn frame, on one body location. */
export interface PowerArmorPiece {
    uid: string | undefined;
    id: string;
    maxHp: number;
    /** maxHp minus the health points lost, never below 0. */
    hp: number;
    /** Damaged: by a critical hit or at 0 HP. It no longer protects its location. */
    broken: boolean;
    /** Marked damaged by a critical hit (saved), whatever its HP. */
    criticalHit: boolean;
}

export interface PowerArmorState {
    /** A frame is worn: the character is "in Power Armor", powered or not. */
    worn: boolean;
    /** Pieces mounted on the worn frame, by location. Empty when no frame is worn. */
    pieces: Partial<Record<GenericBodyPart, PowerArmorPiece>>;
}

/**
 * Sets whose pieces can be worn without a frame, with the STR they need (New Vegas p.97: NCR
 * Salvaged Power Armor). Worn that way they are ordinary armor, without the frame's benefits.
 */
const FRAMELESS_SET_STRENGTH: Readonly<Record<string, number>> = { ncrSalvaged: 9 };

/** True when an equipped item is a Power Armor frame. */
export function isFrameWorn(items: readonly CharacterItem[]): boolean {
    return items.some(item => item.equipped && isPowerArmorFrame(getItemDefinition(item)));
}

/**
 * True when the character wears Power Armor for rules that exclude it ("while wearing Power
 * Armor"): a frame, or a Power Armor piece worn without one (NCR Salvaged).
 */
export function isWearingPowerArmor(items: readonly CharacterItem[]): boolean {
    return items.some(item => {
        if (!item.equipped) {
            return false;
        }
        const data = getItemDefinition(item);
        return isPowerArmorFrame(data) || isPowerArmorPiece(data);
    });
}

/**
 * Whether the item can be worn as far as the frame is concerned: a Power Armor piece is mounted
 * on a worn frame (Corebook p.137), except a frameless set with enough STR. Anything else: true.
 */
export function canMountPowerArmorPiece(
    data: Item | null | undefined,
    frameWorn: boolean,
    strength: number,
): boolean {
    if (!isPowerArmorPiece(data) || frameWorn) {
        return true;
    }
    const required = getFramelessStrength(data);
    return required !== undefined && strength >= required;
}

/** The STR a Power Armor piece needs to be worn without a frame; undefined when it never can. */
export function getFramelessStrength(data: Item | null | undefined): number | undefined {
    return isPowerArmorPiece(data) && data.ARMOR_SET
        ? FRAMELESS_SET_STRENGTH[data.ARMOR_SET]
        : undefined;
}

/**
 * Health points and damaged state of a Power Armor piece, mounted or not; undefined for any
 * other item. The state is saved on the item, so it stays when the piece is taken off.
 */
export function getArmorPieceStatus(item: CharacterItem): PowerArmorPiece | undefined {
    const data = getModdedItemData(item);
    if (!isPowerArmorPiece(data)) {
        return undefined;
    }
    const maxHp = data.HP ?? 0;
    const hp = Math.max(0, maxHp - (item.armorDamage ?? 0));
    return {
        uid: item.uid,
        id: item.id,
        maxHp,
        hp,
        broken: item.armorBroken === true || hp === 0,
        criticalHit: item.armorBroken === true,
    };
}

/** STR of a powered armor frame (Corebook p.140, Enhanced Strength). */
export const POWER_ARMOR_STRENGTH = 11;

/**
 * The STR the character uses: with a worn frame, the frame's STR, or their own when higher
 * (house rule: the manual says the frame's, always). Until the fusion core is tracked, a worn
 * frame counts as powered.
 */
export function getStrengthInPowerArmor(items: readonly CharacterItem[], strength: number): number {
    return isFrameWorn(items) ? Math.max(POWER_ARMOR_STRENGTH, strength) : strength;
}

/**
 * Whether the worn item weighs nothing: the worn frame and the pieces mounted on it are not
 * carried (Corebook p.140). Until the fusion core is tracked, a worn frame counts as powered.
 */
export function isCarriedByFrame(item: CharacterItem, frameWorn: boolean): boolean {
    if (!item.equipped || !frameWorn) {
        return false;
    }
    const data = getItemDefinition(item);
    return isPowerArmorFrame(data) || isPowerArmorPiece(data);
}

/**
 * The Power Armor the character wears, from the physical active items: whether a frame is worn
 * and, for each location, the equipped piece with its current health points.
 */
export function getPowerArmorState(items: readonly CharacterItem[]): PowerArmorState {
    const equipped = items.filter(item => item.equipped);
    const worn = isFrameWorn(equipped);
    const pieces: PowerArmorState['pieces'] = {};
    if (!worn) {
        return { worn, pieces };
    }
    for (const item of equipped) {
        const piece = getArmorPieceStatus(item);
        if (!piece) {
            continue;
        }
        const data = getItemDefinition(item);
        const covered = isType(data, 'apparel') ? data.LOCATIONS_COVERED : [];
        for (const location of mapItemLocations(covered, item.side)) {
            pieces[location] = piece;
        }
    }
    return { worn, pieces };
}
