import type { BodyPart } from '@/features/item/types.ts';
import type {
    Character,
    CharacterItem,
    CompanionId,
    RollerType,
} from '@/features/character/model/types.ts';
import type { ApparelCategory } from '@/features/item/types.ts';
import type { PerkId } from '@/features/character/feats/perks.ts';
import type { TraitId } from '@/features/character/feats/traits.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import type { TFunction } from 'i18next';
import type { SkillType } from '@/features/character/model/skills.ts';
import type { SpecialMap, SpecialType } from '@/features/character/model/special.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import type { BaseItem } from '@/features/item/types.ts';

/** A button in the damage popup: a perk, trait or weapon quality that spends resources. */
export interface FeatRollAction {
    /** Translation key of the button; `<id>Description` is its tooltip. */
    id: PerkId | TraitId | `quality${string}`;
    isApplicable: (char: Character, item: WeaponItem) => boolean;
    getMaxUses?: (char: Character) => number;
    /**
     * Cost of one use. AP come out of the group pool. `ammo` is in shots: the popup multiplies it
     * by the rounds the weapon spends per shot (10 for a Gatling).
     */
    cost?: { ammo?: number; luck?: number; ap?: number };
    /**
     * AP of one use that depend on a value the player enters (such as the target's Defense):
     * the confirmation asks for it and uses this instead of `cost.ap`.
     */
    apCostInput?: { label: string; getCost: (value: number) => number };
    /**
     * Translation key for the number of uses spent at once: when set and more than one use is
     * left, the confirmation lets the player choose how many (each one costs `cost`).
     */
    usesLabel?: string;
    /** Used before the damage roll instead of after it. */
    beforeRoll?: boolean;
    /** While used, this is added to the weapon's Fire Rate (extra dice bought with ammo). */
    fireRateAdd?: number;
    getContent: (t: TFunction, totalDamage: string) => string;
    /**
     * Opens a Combat Dice roll instead of the confirmation (Meltdown's explosion). Rolling uses
     * the action. Texts are translation keys: `description` gets `diceCount`, `result` gets
     * `effectCount`.
     */
    diceRoll?: {
        /** Dice to roll, from the weapon's damage rating (mods included, perk bonuses not). */
        getDiceCount: (damageRating: number) => number;
        title: string;
        description: string;
        result: string;
    };
}

/** One way to spend AP: its cost and what it does (a translation key with its values). */
export interface FeatApOption {
    ap: number;
    text: string;
    values?: Record<string, number>;
}

export type FeatManualAction = { label: string } & (
    | {
          type: 'confirm';
          message: string;
          /** Negative when the action gives Luck back. */
          luckCost: number;
      }
    | {
          type: 'combatDice';
          diceCount: number;
          description: string;
          /** Luck refunded when an Effect is rolled. */
          luckOnEffect?: number;
          /** AP added to the group pool when an Effect is rolled. */
          apOnEffect?: number;
      }
    | {
          /** Spends AP from the group pool; with several options the player picks one. */
          type: 'spendAp';
          options: FeatApOption[];
      }
    | {
          /**
           * Rolls 1d20 on a table for `luckCost` Luck, plus up to `maxApDice` more d20s at 1 AP
           * each. Each result shows the text of the first row whose `upTo` is not below it.
           */
          type: 'd20Table';
          luckCost: number;
          maxApDice: number;
          results: { upTo: number; text: string }[];
      }
    | {
          /** Adds AP to the group pool (and heals, if `hp` is set) after a confirmation. */
          type: 'gainAp';
          message: string;
          ap: number;
          hp?: number;
      }
    | {
          type: 'skillRoll';
          skillId: SkillType;
          usingItem: CharacterItem;
          roller: Exclude<RollerType, undefined>;
          requiredLuck: number;
      }
);

/**
 * A situation of a roll that only the player can confirm, offered in the d20 popup by a feat
 * (Awareness: the Aim was taken at a target within Close range). Its label is `rollCondition<Id>`.
 * What the app can work out by itself (weapon, HP, Power Armor) is never a condition.
 */
export type RollConditionId =
    | 'aimedCloseRange'
    | 'targetInsect'
    | 'targetGlowing'
    | 'targetMutatedAnimal'
    | 'opposedTest'
    | 'threatening'
    | 'targetChosenGender'
    | 'targetMutatedHuman'
    | 'targetRobot'
    | 'targetVulnerable'
    | 'targetSurprised'
    | 'movedIntoReach'
    | 'treatingInjury'
    | 'pressureTrap'
    | 'balanceOrContortion'
    | 'companionAssists';

export interface RollCondition {
    id: RollConditionId;
    /** Shown only while the Aim box is ticked. */
    requiresAim?: boolean;
}

/** What the damage roll knows about the attack. */
export interface AttackContext {
    isAiming: boolean;
    /** Conditions the player ticked in the d20 popup. */
    conditions: readonly RollConditionId[];
    /** The hit location chosen before the attack; absent when it is rolled. */
    hitLocation?: BodyPart | undefined;
}

/** The roll a feat may offer conditions for. */
export interface RollConditionContext {
    /** The weapon of an attack; absent for any other test. */
    itemData?: WeaponItem | undefined;
    skillId?: SkillType | undefined;
    /** SPECIAL the test uses: the row disappears when the player picks another one. */
    special?: SpecialType | undefined;
}

export interface SpecialModifierContext {
    skillId?: SkillType;
    usingItem?: WeaponItem;
}

export interface SpecialModifier {
    special: SpecialType;
    apply: (currentValue: number, baseValue: number) => number;
}

/** What a standing SPECIAL change can depend on (`getSpecialModifiers`). */
export interface SpecialModifierState {
    currentWeight: number;
    /** Absent in the first pass, which gives the SPECIAL that max HP itself is computed from. */
    hp?: { currentHp: number; maxHp: number };
}

export interface LocationDRContext {
    /** True when the character carries more than their maximum carry weight. */
    isEncumbered: boolean;
}

export interface RollComplicationContext {
    itemData?: WeaponItem;
    skillId?: SkillType;
    traits?: TraitId[];
}

export interface RollComplicationModifier {
    /** Negative: the complication range grows (-1 = 19-20). "On a 19 or 20" is the same -1. */
    thresholdDelta?: number;
}

export interface SpecialtySkillBonus {
    bonus: number;
    skills: SkillType[];
}

export interface RollContext {
    /** Skill of the test; absent for companion rolls. */
    skillId?: SkillType;
    /** SPECIAL the test uses (the player may pick another one than the skill's). */
    special?: SpecialType;
    isAiming?: boolean;
    hitLocation?: BodyPart;
    /** Conditions the player ticked in the d20 popup. */
    conditions?: readonly RollConditionId[];
    /** d20s bought for this test. */
    bought?: number;
    /** AP of those d20s paid from the group pool (Cautious Nature). */
    apFromPool?: number;
    /** AP of those d20s the group pool could not pay, given to the GM instead (Daring Nature). */
    apToGm?: number;
}

export interface FeatSelection {
    perks: PerkId[];
    traits: TraitId[];
    origin?: Origin | undefined;
    items?: CharacterItem[];
    /** The active companion: its perks can change its owner's tests. Not passed to the hooks. */
    companion?: { perks: string[] } | undefined;
}

export type GrantedItem = CharacterItem;

/**
 * What every hook receives first: the selection the feat is active in and how many times the
 * feat appears in it (a perk's rank, the copies of a repeatable trait; 1 for the origin).
 */
export interface FeatContext extends FeatSelection {
    rank: number;
}

/** Common behavior implemented by origins, perks and traits. */
export interface FeatImplementation {
    /** Button in the perk/trait list; a function when it depends on the character (rank). */
    manualAction?:
        | FeatManualAction
        | ((ctx: FeatContext, character: Character) => FeatManualAction | undefined);

    getGrantedItems?: (ctx: FeatContext) => GrantedItem[];

    getAvailableCompanions?: (ctx: FeatContext) => CompanionId[];

    getWhitelistedSpecialties?: (ctx: FeatContext) => SkillType[];
    getBlacklistedSpecialties?: (ctx: FeatContext) => SkillType[];

    getSpecialtyPointsBonus?: (ctx: FeatContext) => number;
    getSpecialtySkillBonuses?: (ctx: FeatContext) => SpecialtySkillBonus[];
    getSkillMaxModifier?: (ctx: FeatContext, skillId: SkillType, isSpecialty: boolean) => number;
    getSkillPointsBonus?: (ctx: FeatContext) => number;
    getPerkSlotsBonus?: (ctx: FeatContext) => number;
    /** Lowers how many robot modules fit in the body (BASE_ROBOT_MODULES): the lowest wins. */
    getMaxRobotModules?: (ctx: FeatContext) => number;
    getSpecialAllocationPointsBonus?: (ctx: FeatContext) => number;
    /** Added to the maximum of a SPECIAL (BASE_SPECIAL_MAX). */
    getMaxSpecialValueModifier?: (ctx: FeatContext, special: SpecialType) => number;
    /** Added to the minimum of a SPECIAL (BASE_SPECIAL_MIN). */
    getMinSpecialValueModifier?: (ctx: FeatContext, special: SpecialType) => number;
    /** Lowers the skill maximum (BASE_SKILL_MAX): the lowest value wins. */
    getSkillMaxValue?: (ctx: FeatContext) => number;
    isRadiationImmune?: (ctx: FeatContext) => boolean;
    isPoisonImmune?: (ctx: FeatContext) => boolean;
    getMaxLuckBonus?: (ctx: FeatContext) => number;
    /** Raises the maximum AP the group pool can hold, for the whole party. */
    getGroupApMaxBonus?: (ctx: FeatContext) => number;
    getMaxHpBonus?: (ctx: FeatContext, special: SpecialMap) => number;
    getPoisonResistance?: (ctx: FeatContext, level: number) => number;
    /**
     * Carry weight set by the origin's own rules (robots): when a fixed trait of the origin (or
     * the origin) returns one, it replaces the base and perks and traits no longer change the
     * carry weight or what items weigh. Only equipment bonuses still add to it.
     */
    getFixedMaxWeight?: (ctx: FeatContext) => number | undefined;
    /** Replaces the base carry weight (`getBaseMaxWeight`); at most one may be active. */
    getMaxWeightOverride?: (ctx: FeatContext, special: SpecialMap) => number | undefined;
    modifyMaxWeight?: (ctx: FeatContext, currentMaxWeight: number, special: SpecialMap) => number;
    getItemWeightMultiplier?: (
        ctx: FeatContext,
        itemData: Pick<BaseItem, 'TYPE' | 'CATEGORY'>,
        equipped: boolean,
    ) => number;
    getMeleeDamageBonus?: (ctx: FeatContext) => number;

    getWeaponItemEffects?: (
        ctx: FeatContext,
        itemData: WeaponItem,
        inventoryItems: CharacterItem[],
    ) => string[];
    /**
     * `itemData` is the weapon with its mods. A condition on a weapon stat (Commando: Fire Rate 3+)
     * reads it from there, never with what other perks and traits add (README, house rules).
     */
    getDamageRatingBonus?: (
        ctx: FeatContext,
        character: Character,
        item: CharacterItem,
        itemData: WeaponItem,
        isSneakAttack?: boolean,
        conditions?: readonly RollConditionId[],
    ) => number;
    getFireRateBonus?: (ctx: FeatContext, character: Character, itemData: WeaponItem) => number;
    getWeaponEffects?: (
        ctx: FeatContext,
        character: Character,
        itemData: WeaponItem,
        attack: AttackContext,
    ) => string[];
    /** Qualities the weapon gains for this attack only (Enforcer: Debilitating). */
    getAttackQualities?: (
        ctx: FeatContext,
        itemData: WeaponItem,
        attack: AttackContext,
    ) => string[];
    /** Conditions the d20 popup offers as checkboxes for this roll. */
    getRollConditions?: (ctx: FeatContext, roll: RollConditionContext) => RollCondition[];
    /** True when choosing this hit location does not make the attack harder (Center Mass). */
    ignoresHitLocationDifficulty?: (
        ctx: FeatContext,
        itemData: WeaponItem,
        attack: AttackContext & { hitLocation: BodyPart },
    ) => boolean;

    getRollActions?: (ctx: FeatContext, character: Character) => FeatRollAction[];
    getFreeRerolls?: (
        ctx: FeatContext,
        character: Character,
        itemData?: WeaponItem,
        roll?: RollContext,
    ) => number;
    getBlacklistedPerks?: (ctx: FeatContext) => PerkId[];
    getAllowedApparelCategories?: (ctx: FeatContext) => ApparelCategory[];
    /**
     * Changes to SPECIAL that hold for everything the character does (tests, defense, initiative,
     * carry weight, HP, Luck…), not for perk requirements or allocation. See `effectiveSpecial`.
     */
    getSpecialModifiers?: (ctx: FeatContext, state: SpecialModifierState) => SpecialModifier[];
    /** Changes for a roll only, applied after `getSpecialModifiers` ("counts as" values). */
    getRollSpecialModifiers?: (
        ctx: FeatContext,
        character: Character,
        context: SpecialModifierContext,
    ) => SpecialModifier[];
    getRollComplicationModifiers?: (
        ctx: FeatContext,
        character: Character,
        context: RollComplicationContext,
    ) => RollComplicationModifier;
    getLocationDRBonus?: (
        ctx: FeatContext,
        special: SpecialMap,
        items: CharacterItem[],
        context: LocationDRContext,
    ) => Partial<Record<'physical' | 'energy' | 'radiation', number>>;
}

export type PerkImplementation = FeatImplementation & { id: PerkId };

/** A companion perk that changes a test of the companion's owner. */
export type CompanionPerkImplementation = FeatImplementation & { id: `companionPerk${string}` };
export type TraitImplementation = FeatImplementation & { id: TraitId };
