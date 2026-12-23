import type { Character, CharacterItem } from '@/features/character/model/types.ts';
import type { SkillType } from '@/features/character/model/skills.ts';
import type { SpecialType } from '@/features/character/model/special.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import type { AttackContext } from './types.ts';
import {
    getAttackQualities,
    getDamageRatingBonus,
    getFreeRerolls,
    getHitLocationDifficulty,
    getWeaponEffects,
} from './rules.ts';

/** The options of a d20 roll the player sets before rolling. */
export interface RollOptions extends AttackContext {
    isSneakAttack: boolean;
}

export interface RollSubject {
    skillId?: SkillType | undefined;
    special?: SpecialType | undefined;
    weapon?: { item: CharacterItem; itemData: WeaponItem } | undefined;
}

/** What an option changes. Only what differs is listed. */
export interface RollOptionEffect {
    rerolls: number;
    difficulty: number;
    damageDice: number;
    /** Effects and qualities gained; `rank` for the ranked ones (Piercing). */
    gained: { id: string; rank?: number }[];
}

/** A sneak attack gives Vicious, or +2 CD when the weapon already has it (Corebook p.29). */
export function getSneakAttackDice(isSneakAttack: boolean, hasVicious: boolean): number {
    return isSneakAttack && hasVicious ? 2 : 0;
}

function getOutcome(character: Character, subject: RollSubject, options: RollOptions) {
    const { skillId, special, weapon } = subject;
    const { isAiming, isSneakAttack, conditions, hitLocation } = options;
    const rerolls =
        (isAiming ? 1 : 0) +
        getFreeRerolls(character, weapon?.itemData, {
            isAiming,
            conditions,
            ...(skillId ? { skillId } : {}),
            ...(special ? { special } : {}),
            ...(hitLocation ? { hitLocation } : {}),
        });
    // Rank of each effect and quality (0: it has none)
    const features = new Map<string, number>();
    if (!weapon) {
        return { rerolls, difficulty: 0, damageDice: 0, features };
    }
    const { item, itemData } = weapon;
    for (const { effect, level, bonus } of getWeaponEffects(character, itemData, options)) {
        features.set(effect, (level ?? 0) + (bonus ?? 0));
    }
    const sneakDice = getSneakAttackDice(isSneakAttack, features.has('effectVicious'));
    if (isSneakAttack) {
        features.set('effectVicious', 0);
    }
    for (const quality of getAttackQualities(character, itemData, options)) {
        features.set(quality, 0);
    }
    return {
        rerolls,
        difficulty: getHitLocationDifficulty(character, itemData, options),
        damageDice:
            sneakDice + getDamageRatingBonus(character, item, itemData, isSneakAttack, conditions),
        features,
    };
}

/**
 * What the options `on` give that `off` do not, from the rules themselves: the text beside an
 * option of the d20 popup can never disagree with what the roll does.
 */
export function compareRollOptions(
    character: Character,
    subject: RollSubject,
    off: RollOptions,
    on: RollOptions,
): RollOptionEffect {
    const before = getOutcome(character, subject, off);
    const after = getOutcome(character, subject, on);
    return {
        rerolls: after.rerolls - before.rerolls,
        difficulty: after.difficulty - before.difficulty,
        damageDice: after.damageDice - before.damageDice,
        gained: [...after.features].flatMap(([id, rank]) => {
            const gain = rank - (before.features.get(id) ?? 0);
            if (gain > 0) {
                return [{ id, rank: gain }];
            }
            return before.features.has(id) ? [] : [{ id }];
        }),
    };
}
