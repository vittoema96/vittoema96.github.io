// NPC presets and enemy weapons of the Overseer's COMBAT tab (Corebook, Non-player characters).
// Pure data and rules: no React, no storage.

import {
    getSkillForWeaponCategory,
    getSpecialForWeaponCategory,
} from '@/features/character/calculations/equipment.ts';
import { getStrengthMeleeDamage } from '@/features/character/calculations/meleeDamage.ts';
import {
    COMPANION_SKILLS,
    COMPANION_SPECIAL,
    isCreatureSpecialty,
    type CompanionSkillType,
    type CompanionSpecialType,
} from '@/features/character/model/companion.ts';
import { SKILLS, type SkillType } from '@/features/character/model/skills.ts';
import { SPECIAL, type SpecialMap, type SpecialType } from '@/features/character/model/special.ts';
import type { DamageType, WeaponCategory } from '@/features/item/types.ts';
import { isCloseCombat } from '@/features/item/utils.ts';

export const NPC_KINDS = ['creature', 'character'] as const;
export type NpcKind = (typeof NPC_KINDS)[number];

export const CREATURE_GRADES = ['normal', 'mighty', 'legendary'] as const;
export const CHARACTER_GRADES = ['normal', 'notable', 'major'] as const;
export const NPC_GRADES = ['normal', 'mighty', 'legendary', 'notable', 'major'] as const;
export type NpcGrade = (typeof NPC_GRADES)[number];

export const NPC_DR_TYPES = ['physical', 'energy', 'radiation', 'poison'] as const;
export type NpcDrType = (typeof NPC_DR_TYPES)[number];
export type NpcDr = Record<NpcDrType, number>;

/** Hit-location tables an NPC can use: the same as the damage popup's. */
export const NPC_ANATOMIES = ['humanoid', 'mrHandy', 'securitron'] as const;
export type NpcAnatomy = (typeof NPC_ANATOMIES)[number];

/** The locations of each table, head first. */
export const NPC_LOCATIONS: Record<NpcAnatomy, readonly string[]> = {
    humanoid: ['head', 'torso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'],
    mrHandy: [
        'robotPartOptics',
        'robotPartBody',
        'robotPartArm1',
        'robotPartArm2',
        'robotPartArm3',
        'robotPartThrusters',
    ],
    securitron: ['head', 'torso', 'leftArm', 'rightArm', 'robotPartWheel'],
};

/** Damage resistance of some locations, in place of the whole-body one. */
export type NpcDrZone = { locations: string[]; dr: NpcDr };
export const MAX_DR_ZONES = 6;

export const emptyDr = (): NpcDr => ({ physical: 0, energy: 0, radiation: 0, poison: 0 });

/**
 * A saved NPC. Creatures use Body/Mind and Melee/Guns/Other, characters the full SPECIAL and
 * skills; both sets are kept, so switching kind loses nothing. `hp`, `initiative` and `defense`
 * are null when they follow the rules (see getNpcStats).
 */
export type NpcPreset = {
    id: string;
    name: string;
    kind: NpcKind;
    grade: NpcGrade;
    level: number;
    body: number;
    mind: number;
    melee: number;
    /** null: the creature cannot make ranged attacks (Guns "–"). */
    guns: number | null;
    other: number;
    special: SpecialMap;
    skills: Partial<Record<SkillType, number>>;
    tags: SkillType[];
    hp: number | null;
    initiative: number | null;
    defense: number | null;
    /** Damage resistance of every location no zone covers. */
    dr: NpcDr;
    anatomy: NpcAnatomy;
    /** Locations with their own damage resistance; a location is in one zone at most. */
    drZones: NpcDrZone[];
    notes: string;
};

/** Grades allowed for a kind; any other grade reads as normal. */
export function getGrades(kind: NpcKind): readonly NpcGrade[] {
    return kind === 'creature' ? CREATURE_GRADES : CHARACTER_GRADES;
}

export function getGrade(preset: Pick<NpcPreset, 'kind' | 'grade'>): NpcGrade {
    return getGrades(preset.kind).includes(preset.grade) ? preset.grade : 'normal';
}

export function createNpcPreset(id: string, kind: NpcKind = 'creature'): NpcPreset {
    return {
        id,
        name: '',
        kind,
        grade: 'normal',
        level: 1,
        body: 5,
        mind: 4,
        melee: 2,
        guns: null,
        other: 1,
        special: {
            strength: 5,
            perception: 5,
            endurance: 5,
            charisma: 5,
            intelligence: 5,
            agility: 5,
            luck: 5,
        },
        skills: {},
        tags: [],
        hp: null,
        initiative: null,
        defense: null,
        dr: emptyDr(),
        anatomy: 'humanoid',
        drZones: [],
        notes: '',
    };
}

export type NpcStats = {
    maxHp: number;
    initiative: number;
    defense: number;
    /** Luck points of Notable (half LCK, up) and Major (LCK) characters; 0 otherwise. */
    luckPoints: number;
    /** Melee damage bonus of a character (from STR); creatures have it in their attacks. */
    meleeBonus: number;
};

/** The values the rules give, before the preset's own overrides. */
export function getNpcRuleStats(preset: NpcPreset): NpcStats {
    const grade = getGrade(preset);
    if (preset.kind === 'creature') {
        const multiplier = grade === 'mighty' ? 2 : grade === 'legendary' ? 3 : 1;
        return {
            maxHp: (preset.body + preset.level) * multiplier,
            initiative: preset.body + preset.mind,
            defense: 1,
            luckPoints: 0,
            meleeBonus: 0,
        };
    }
    const { special } = preset;
    const luckHp = grade === 'notable' ? special.luck : grade === 'major' ? special.luck * 2 : 0;
    const initiativeBonus = grade === 'notable' ? 2 : grade === 'major' ? 4 : 0;
    return {
        maxHp: special.endurance + preset.level + luckHp,
        initiative: special.perception + special.agility + initiativeBonus,
        defense: special.agility >= 9 ? 2 : 1,
        luckPoints:
            grade === 'notable'
                ? Math.ceil(special.luck / 2)
                : grade === 'major'
                  ? special.luck
                  : 0,
        meleeBonus: getStrengthMeleeDamage(special.strength),
    };
}

/** What the NPC fights with: the rules' values, replaced by the preset's overrides. */
export function getNpcStats(preset: NpcPreset): NpcStats {
    const rules = getNpcRuleStats(preset);
    return {
        ...rules,
        maxHp: preset.hp ?? rules.maxHp,
        initiative: preset.initiative ?? rules.initiative,
        defense: preset.defense ?? rules.defense,
    };
}

/** The zones that apply to the preset's anatomy: only its own locations, and none left empty. */
export function getDrZones(preset: Pick<NpcPreset, 'anatomy' | 'drZones'>): NpcDrZone[] {
    const locations = NPC_LOCATIONS[preset.anatomy];
    return preset.drZones
        .map(zone => ({ ...zone, locations: locations.filter(l => zone.locations.includes(l)) }))
        .filter(zone => zone.locations.length > 0);
}

/** Damage resistance of one location: its zone's, or the whole-body one. */
export function getNpcDr(preset: Pick<NpcPreset, 'anatomy' | 'drZones' | 'dr'>, location: string) {
    return getDrZones(preset).find(zone => zone.locations.includes(location))?.dr ?? preset.dr;
}

export type NpcAttribute = SpecialType | CompanionSpecialType;
export type NpcSkill = SkillType | CompanionSkillType;

export function getNpcAttributes(kind: NpcKind): readonly NpcAttribute[] {
    return kind === 'creature' ? COMPANION_SPECIAL : SPECIAL;
}

export function getNpcSkills(kind: NpcKind): readonly NpcSkill[] {
    return kind === 'creature' ? COMPANION_SKILLS : SKILLS;
}

/** Body for STR, END and AGI tests, Mind for the others (Corebook, Creatures). */
export function getCreatureAttribute(special: SpecialType): CompanionSpecialType {
    return special === 'strength' || special === 'endurance' || special === 'agility'
        ? 'body'
        : 'mind';
}

/** Attribute and skill an attack with a weapon of `category` uses. */
export function getNpcAttackTest(
    kind: NpcKind,
    category: WeaponCategory,
): { attribute: NpcAttribute; skill: NpcSkill } {
    const special = getSpecialForWeaponCategory(category);
    if (kind === 'creature') {
        return {
            attribute: getCreatureAttribute(special),
            skill: isCloseCombat(category) ? 'melee' : 'guns',
        };
    }
    return { attribute: special, skill: getSkillForWeaponCategory(category) };
}

export type NpcTest = {
    attributeValue: number;
    skillValue: number;
    targetNumber: number;
    /** Dice up to this value count two successes: the skill's rank when it is a Specialty. */
    critMax: number;
    /** The creature has no Guns rating: it cannot make ranged attacks. */
    unavailable: boolean;
};

/** Target number and critical range of a test of `preset` with an attribute and a skill. */
export function getNpcTest(preset: NpcPreset, attribute: string, skill: string): NpcTest {
    let attributeValue: number;
    let skillValue: number;
    let tagged: boolean;
    let unavailable = false;
    if (preset.kind === 'creature') {
        attributeValue = attribute === 'mind' ? preset.mind : preset.body;
        if (skill === 'guns') {
            unavailable = preset.guns === null;
            skillValue = preset.guns ?? 0;
        } else {
            skillValue = skill === 'other' ? preset.other : preset.melee;
        }
        tagged = isCreatureSpecialty(skill);
    } else {
        attributeValue = preset.special[attribute as SpecialType] ?? 0;
        skillValue = preset.skills[skill as SkillType] ?? 0;
        tagged = preset.tags.includes(skill as SkillType);
    }
    return {
        attributeValue,
        skillValue,
        targetNumber: attributeValue + skillValue,
        critMax: tagged ? Math.max(skillValue, 1) : 1,
        unavailable,
    };
}

// *---- Enemy weapons ----*

/** A weapon the Overseer made up (creature claws, a unique gun): stats only, no database entry. */
export type CustomNpcWeapon = {
    name: string;
    category: WeaponCategory;
    damage: number;
    damageType: DamageType;
    fireRate: number;
    effects: string[];
};

/**
 * One row of the arsenal: a database weapon (by ID, with its mods) or a custom one. No quantity:
 * a database weapon is there once for each set of mods.
 */
export type ArsenalEntry =
    | { key: string; weaponId: string; mods: string[] }
    | { key: string; custom: CustomNpcWeapon };

/** Whether `entry` is the database weapon `weaponId` with the same mods, in any order. */
export function isSameArsenalWeapon(entry: ArsenalEntry, weaponId: string, mods: string[]) {
    if (!('weaponId' in entry) || entry.weaponId !== weaponId) {
        return false;
    }
    return entry.mods.length === mods.length && mods.every(mod => entry.mods.includes(mod));
}

/** A weapon as the NPC attack popups read it, whatever its source. */
export type NpcWeapon = {
    /** Translation key (database weapon) or the custom name. */
    name: string;
    isCustom: boolean;
    /** Mods of a database weapon, already applied to the values below. */
    mods: string[];
    category: WeaponCategory;
    damage: number;
    damageTypes: DamageType[];
    fireRate: number;
    effects: string[];
    qualities: string[];
};

/** Effects a custom weapon may have; the ones with a rating carry it after a colon. */
export const CUSTOM_WEAPON_EFFECTS = [
    'effectArc:1',
    'effectBreaking',
    'effectBurst',
    'effectFreeze',
    'effectPersistent',
    'effectPiercing:1',
    'effectPoisonous',
    'effectRadioactive',
    'effectSpread',
    'effectStun',
    'effectVicious',
] as const;

/** `effectPiercing:2` → { effect: 'effectPiercing', rating: 2 }; no rating → 0. */
export function parseEffect(raw: string): { effect: string; rating: number } {
    const [effect = raw, rating] = raw.split(':');
    return { effect, rating: Number(rating) || 0 };
}

/**
 * d6 of an NPC's damage roll: the weapon's, plus the melee bonus of a character on a melee
 * attack, plus the Fire Rate (twice for Gatling) when it lets rip.
 */
export function getNpcDamageDice(
    weapon: NpcWeapon,
    options: { meleeBonus: number; letRip: boolean },
): number {
    const melee = isCloseCombat(weapon.category) ? options.meleeBonus : 0;
    const gatling = weapon.qualities.includes('qualityGatling') ? 2 : 1;
    const rip = options.letRip ? weapon.fireRate * gatling : 0;
    return weapon.damage + melee + rip;
}

/** AP to buy the d20s beyond the first two: 1, 2 and 3 for the third, fourth and fifth. */
export function getBoughtDiceCost(bought: number): number {
    return [0, 1, 3, 6][Math.max(0, Math.min(3, bought))]!;
}
