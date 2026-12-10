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
    /** Cost of one use. AP come out of the group pool. */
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
    /** While used, the weapon's Fire Rate (extra dice bought with ammo) is multiplied by this. */
    fireRateMultiplier?: number;
    getContent: (t: TFunction, totalDamage: string) => string;
    modalId?: string;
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

export interface SpecialModifierContext {
    skillId?: SkillType;
    usingItem?: WeaponItem;
}

export interface SpecialModifier {
    special: SpecialType;
    apply: (currentValue: number, baseValue: number) => number;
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
    thresholdDelta?: number;
    additionalThresholds?: number[];
}

export interface SpecialtySkillBonus {
    bonus: number;
    skills: SkillType[];
}

export interface RollContext {
    hitLocation?: BodyPart;
    /** d20s bought for this test. */
    bought?: number;
    /** AP of those d20s paid from the group pool (Cautious Nature). */
    apFromPool?: number;
    /** AP of those d20s the group pool could not pay, given to the GM instead (Daring Nature). */
    apToGm?: number;
}

export interface Toggleables {
    hitLocation?: BodyPart[];
}

export interface FeatSelection {
    perks: PerkId[];
    traits: TraitId[];
    origin?: Origin | undefined;
    items?: CharacterItem[];
}

export type GrantedItem = CharacterItem;

/** Common behavior implemented by origins, perks and traits. */
export interface FeatImplementation {
    /** Button in the perk/trait list; a function when it depends on the character (rank). */
    manualAction?: FeatManualAction | ((character: Character) => FeatManualAction | undefined);

    getGrantedItems?: (selection: FeatSelection) => GrantedItem[];

    getAvailableCompanions?: () => CompanionId[];

    getWhitelistedSpecialties?: () => SkillType[];
    getBlacklistedSpecialties?: () => SkillType[];

    getSpecialtyPointsBonus?: (perks: PerkId[], traits: TraitId[]) => number;
    getSpecialtySkillBonuses?: (perks: PerkId[], traits: TraitId[]) => SpecialtySkillBonus[];
    getSkillMaxModifier?: (
        skillId: SkillType,
        isSpecialty: boolean,
        perks: PerkId[],
        traits: TraitId[],
    ) => number;
    getSkillPointsBonus?: (perks: PerkId[], traits: TraitId[]) => number;
    getPerkSlotsBonus?: (perks: PerkId[], traits: TraitId[]) => number;
    getSpecialAllocationPointsBonus?: (perks: PerkId[], traits: TraitId[]) => number;
    getMaxSpecialValueModifier?: (
        special: SpecialType,
        perks: PerkId[],
        traits: TraitId[],
    ) => number;
    getMinSpecialValueModifier?: (
        special: SpecialType,
        perks: PerkId[],
        traits: TraitId[],
    ) => number;
    getSkillMaxValue?: () => number;
    isRadiationImmune?: () => boolean;
    isPoisonImmune?: () => boolean;
    getMaxLuckBonus?: (perks: PerkId[], traits: TraitId[]) => number;
    /** Raises the maximum AP the group pool can hold, for the whole party. */
    getGroupApMaxBonus?: () => number;
    getMaxHpBonus?: (special: SpecialMap, perks: PerkId[], traits: TraitId[]) => number;
    getPoisonResistance?: (level: number) => number;
    getMaxWeightOverride?: (
        special: SpecialMap,
        perks: PerkId[],
        traits: TraitId[],
    ) => number | undefined;
    modifyMaxWeight?: (
        currentMaxWeight: number,
        special: SpecialMap,
        perks: PerkId[],
        traits: TraitId[],
    ) => number;
    getItemWeightMultiplier?: (
        itemData: Pick<BaseItem, 'TYPE' | 'CATEGORY'>,
        perks: PerkId[],
        traits: TraitId[],
        equipped: boolean,
    ) => number;
    getMeleeDamageBonus?: (perks: PerkId[], traits: TraitId[]) => number;

    getWeaponItemEffects?: (
        itemData: WeaponItem,
        perks: PerkId[],
        inventoryItems?: CharacterItem[],
    ) => string[];
    getDamageRatingBonus?: (
        character: Character,
        item: CharacterItem,
        itemData: WeaponItem,
        isSneakAttack?: boolean,
    ) => number;
    getFireRateBonus?: (character: Character, itemData: WeaponItem) => number;
    getWeaponEffects?: (
        character: Character,
        itemData: WeaponItem,
        isAiming: boolean,
    ) => `${string}:${number}`[];

    getRollActions?: (character: Character) => FeatRollAction[];
    getFreeRerolls?: (character: Character, itemData?: WeaponItem, context?: RollContext) => number;
    getBlacklistedPerks?: () => PerkId[];
    getAllowedApparelCategories?: () => ApparelCategory[];
    getRollSpecialModifiers?: (
        character: Character,
        context: SpecialModifierContext,
    ) => SpecialModifier[];
    getRollComplicationModifiers?: (
        character: Character,
        context: RollComplicationContext,
    ) => RollComplicationModifier;
    getRollToggleables?: (character: Character, itemData: WeaponItem) => Toggleables;
    getLocationDRBonus?: (
        special: SpecialMap,
        items: CharacterItem[],
        perks: PerkId[],
        traits: TraitId[],
        context: LocationDRContext,
    ) => Partial<Record<'physical' | 'energy' | 'radiation', number>>;
}

export type PerkImplementation = FeatImplementation & { id: PerkId };
export type TraitImplementation = FeatImplementation & { id: TraitId };
