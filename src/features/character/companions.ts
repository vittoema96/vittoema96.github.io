import type { CompanionId } from '@/features/character/model/types.ts';
import type {
    CompanionData,
    CompanionSkillType,
    CompanionTypeDefinition,
} from '@/features/character/model/companion.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import { isCloseCombat } from '@/features/item/utils.ts';
import { defaultEyebot } from '@/features/character/feats/perks/perkRobotWrangler.ts';
import { defaultDog } from '@/features/character/feats/perks/perkDogmeat.ts';

/**
 * All companion type definitions
 */
export const COMPANION_TYPES: Record<CompanionId, CompanionTypeDefinition> = {
    eyebot: defaultEyebot,
    dog: defaultDog,
    // TODO move these definitions in their respective perk*.ts file
    mrHandy: {
        type: 'mrHandy',
        special: {
            body: 5,
            mind: 5,
        },
        skills: {
            melee: 2,
            guns: 2,
            other: 2,
        },
        maxHp: 10,
        defense: 2,
        dr: {
            physical: 3,
            energy: 3,
            radiation: Infinity,
            poison: Infinity,
        },
        items: [],
    },
    humanoid: {
        type: 'humanoid',
        special: {
            body: 5,
            mind: 5,
        },
        skills: {
            melee: 3,
            guns: 3,
            other: 2,
        },
        maxHp: 10,
        defense: 2,
        dr: {
            physical: 0,
            energy: 0,
            radiation: 0,
            poison: 0,
        },
        items: [],
    },
};

/**
 * A saved companion with the values of its type the player cannot change (skills, attacks, max
 * HP, Defense, DR): a fix to a type's profile reaches companions that are already saved.
 */
export function withTypeDefaults(companion: CompanionData): CompanionData {
    const { skills, items, maxHp, defense, dr } = COMPANION_TYPES[companion.type];
    return { ...companion, skills, items, maxHp, defense, dr };
}

/** The skill a companion attacks with: the one its type gives the attack, else by category. */
export function getCompanionAttackSkill(
    companion: CompanionData,
    weapon: Pick<WeaponItem, 'ID' | 'CATEGORY'>,
): CompanionSkillType {
    return (
        companion.items.find(attack => attack.id === weapon.ID)?.skill ??
        (isCloseCombat(weapon.CATEGORY) ? 'melee' : 'guns')
    );
}

/** BODY/MIND points of a companion: +1 at level 3 and every odd level after that. */
export function getCompanionSpecialPoints(level: number): number {
    return Math.floor((level - 1) / 2);
}

/** Companion perks: one at level 5 and every 5 levels after that. */
export function getCompanionPerkSlots(level: number): number {
    return Math.floor(level / 5);
}

/** What is left to assign (negative: too much assigned): BODY/MIND points and perk slots. */
export function getCompanionAllocation(
    companion: CompanionData,
    level: number,
): { specialPoints: number; perkSlots: number } {
    const base = COMPANION_TYPES[companion.type].special;
    const used = companion.special.body + companion.special.mind - base.body - base.mind;
    return {
        specialPoints: getCompanionSpecialPoints(level) - used,
        perkSlots: getCompanionPerkSlots(level) - companion.perks.filter(Boolean).length,
    };
}

/**
 * Create a default companion data object from a companion type
 */
export function createDefaultCompanion(companionId: CompanionId): CompanionData {
    const data = COMPANION_TYPES[companionId];
    return {
        ...data,
        currentHp: data.maxHp,
        perks: [],
    };
}
