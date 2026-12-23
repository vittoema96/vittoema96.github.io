import type { Character, CharacterItem, CompanionId } from '@/features/character/model/types.ts';
import type { PerkId } from './perks.ts';
import type { TraitId } from './traits.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import { BASE_SKILL_MAX, type SkillType } from '@/features/character/model/skills.ts';
import type { SpecialMap, SpecialType } from '@/features/character/model/special.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import type { BaseItem } from '@/features/item/types.ts';
import type { ApparelCategory } from '@/features/item/types.ts';
import { getActiveFeatContexts } from './registry.ts';
import type { ActiveFeat } from './registry.ts';
import { getFixedTraits } from './traits.ts';
import { mergeWeaponEffects } from './weaponEffectMerge.ts';
import type {
    AttackContext,
    FeatContext,
    FeatManualAction,
    FeatSelection,
    LocationDRContext,
    RollCondition,
    RollConditionContext,
    RollConditionId,
    RollContext,
    RollComplicationContext,
    RollComplicationModifier,
    SpecialModifierContext,
    SpecialModifierState,
    SpecialtySkillBonus,
} from './types.ts';

type FeatHook<T> = (feat: ActiveFeat, ctx: FeatContext) => T;

function sumActiveFeatModifiers(
    selection: FeatSelection,
    getModifier: FeatHook<number | undefined>,
): number {
    return getActiveFeatContexts(selection).reduce(
        (total, { feat, ctx }) => total + (getModifier(feat, ctx) ?? 0),
        0,
    );
}

function collectActiveFeatValues<T>(
    selection: FeatSelection,
    getValues: FeatHook<T[] | undefined>,
): T[] {
    return getActiveFeatContexts(selection).flatMap(({ feat, ctx }) => getValues(feat, ctx) ?? []);
}

/** The values a hook returns, in feat order, leaving out the feats that return none. */
function mapActiveFeatValues<T>(selection: FeatSelection, getValue: FeatHook<T | undefined>): T[] {
    return getActiveFeatContexts(selection)
        .map(({ feat, ctx }) => getValue(feat, ctx))
        .filter((value): value is T => value !== undefined);
}

export function getManualActions(character: Character): Map<string, FeatManualAction> {
    const actions = new Map<string, FeatManualAction>();
    for (const { feat, ctx } of getActiveFeatContexts(character)) {
        const action =
            typeof feat.manualAction === 'function'
                ? feat.manualAction(ctx, character)
                : feat.manualAction;
        if (feat.id && action) {
            actions.set(feat.id, action);
        }
    }
    return actions;
}

export function getSpecialtyPointsBonus(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getSpecialtyPointsBonus?.(ctx),
    );
}

export function getMaxSpecialValueModifier(
    special: SpecialType,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getMaxSpecialValueModifier?.(ctx, special),
    );
}

export function getMinSpecialValueModifier(
    special: SpecialType,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getMinSpecialValueModifier?.(ctx, special),
    );
}

export function getSkillMaxValue(perks: PerkId[], traits: TraitId[], origin: Origin): number {
    return Math.min(
        BASE_SKILL_MAX,
        ...mapActiveFeatValues({ perks, traits, origin }, (feat, ctx) =>
            feat.getSkillMaxValue?.(ctx),
        ),
    );
}

export function hasRadiationImmunity(perks: PerkId[], traits: TraitId[], origin?: Origin): boolean {
    return getActiveFeatContexts({ perks, traits, origin }).some(
        ({ feat, ctx }) => feat.isRadiationImmune?.(ctx) === true,
    );
}

export function hasPoisonImmunity(perks: PerkId[], traits: TraitId[], origin?: Origin): boolean {
    return getActiveFeatContexts({ perks, traits, origin }).some(
        ({ feat, ctx }) => feat.isPoisonImmune?.(ctx) === true,
    );
}

export function getWhitelistedSpecialties(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): SkillType[] {
    return collectActiveFeatValues({ perks, traits, origin }, (feat, ctx) =>
        feat.getWhitelistedSpecialties?.(ctx),
    );
}

export function getAllowedApparelCategories(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): Set<string> | undefined {
    const restrictions = mapActiveFeatValues<ApparelCategory[]>(
        { perks, traits, origin },
        (feat, ctx) => feat.getAllowedApparelCategories?.(ctx),
    );

    if (restrictions.length === 0) {
        return undefined;
    }

    return restrictions.reduce(
        (allowed, categories) => new Set(categories.filter(category => allowed.has(category))),
        new Set(restrictions[0]),
    );
}

export function getSpecialtySkillBonuses(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): SpecialtySkillBonus[] {
    return collectActiveFeatValues({ perks, traits, origin }, (feat, ctx) =>
        feat.getSpecialtySkillBonuses?.(ctx),
    );
}

export function getSkillMaxModifier(
    skillId: SkillType,
    isSpecialty: boolean,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getSkillMaxModifier?.(ctx, skillId, isSpecialty),
    );
}

export function getSkillPointsBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getSkillPointsBonus?.(ctx),
    );
}

export function getPerkSlotsBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getPerkSlotsBonus?.(ctx),
    );
}

export function getPerkSlotCount(
    level: number,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return level + getPerkSlotsBonus(perks, traits, origin);
}

/** Robot modules a robot can have installed at the same time (Corebook, Robot Modules). */
const BASE_ROBOT_MODULES = 3;

export function getMaxRobotModules(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return Math.min(
        BASE_ROBOT_MODULES,
        ...mapActiveFeatValues({ perks, traits, origin }, (feat, ctx) =>
            feat.getMaxRobotModules?.(ctx),
        ),
    );
}

export function getBlacklistedSpecialties(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): SkillType[] {
    return collectActiveFeatValues({ perks, traits, origin }, (feat, ctx) =>
        feat.getBlacklistedSpecialties?.(ctx),
    );
}

export function getSpecialAllocationPointsBonus(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getSpecialAllocationPointsBonus?.(ctx),
    );
}

export function getMaxLuckBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getMaxLuckBonus?.(ctx),
    );
}

export function getGroupApMaxBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getGroupApMaxBonus?.(ctx),
    );
}

export function getMaxHpBonus(
    special: SpecialMap,
    perks: PerkId[],
    traits: TraitId[] = [],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getMaxHpBonus?.(ctx, special),
    );
}

export function getPoisonResistance(
    level: number,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getPoisonResistance?.(ctx, level),
    );
}

export function getMaxWeightOverride(
    special: SpecialMap,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number | undefined {
    const overrides = mapActiveFeatValues({ perks, traits, origin }, (feat, ctx) =>
        feat.getMaxWeightOverride?.(ctx, special),
    );
    if (overrides.length > 1) {
        throw new Error('Multiple maximum carry weight overrides are active');
    }
    return overrides[0];
}

/**
 * Carry weight fixed by the origin's own rules (robots), from the origin and its fixed traits
 * only: what the player selected never changes it. When set, perks and traits no longer change
 * the carry weight or what items weigh.
 */
export function getFixedMaxWeight(origin: Origin): number | undefined {
    const fixed = mapActiveFeatValues(
        { perks: [], traits: getFixedTraits(origin.id), origin },
        (feat, ctx) => feat.getFixedMaxWeight?.(ctx),
    );
    if (fixed.length > 1) {
        throw new Error('Multiple fixed maximum carry weights are active');
    }
    return fixed[0];
}

export function applyMaxWeightModifiers(
    currentMaxWeight: number,
    special: SpecialMap,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return getActiveFeatContexts({ perks, traits, origin }).reduce(
        (weight, { feat, ctx }) => feat.modifyMaxWeight?.(ctx, weight, special) ?? weight,
        currentMaxWeight,
    );
}

export function getItemWeightMultiplier(
    itemData: Pick<BaseItem, 'TYPE' | 'CATEGORY'>,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
    equipped = false,
): number {
    return getActiveFeatContexts({ perks, traits, origin }).reduce(
        (multiplier, { feat, ctx }) =>
            multiplier * (feat.getItemWeightMultiplier?.(ctx, itemData, equipped) ?? 1),
        1,
    );
}

export function getWeaponItemEffects(
    itemData: WeaponItem,
    perks: PerkId[],
    inventoryItems: CharacterItem[] = [],
): string[] {
    return collectActiveFeatValues({ perks, traits: [] }, (feat, ctx) =>
        feat.getWeaponItemEffects?.(ctx, itemData, inventoryItems),
    );
}

export function getMeleeDamageBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, (feat, ctx) =>
        feat.getMeleeDamageBonus?.(ctx),
    );
}

export function getDamageRatingBonus(
    character: Character,
    item: CharacterItem,
    itemData: WeaponItem,
    isSneakAttack?: boolean,
    conditions: readonly RollConditionId[] = [],
): number {
    return sumActiveFeatModifiers(character, (feat, ctx) =>
        feat.getDamageRatingBonus?.(ctx, character, item, itemData, isSneakAttack, conditions),
    );
}

export function getFireRateBonus(character: Character, itemData: WeaponItem): number {
    return sumActiveFeatModifiers(character, (feat, ctx) =>
        feat.getFireRateBonus?.(ctx, character, itemData),
    );
}

export function getAvailableCompanions(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): CompanionId[] {
    return collectActiveFeatValues({ perks, traits, origin }, (feat, ctx) =>
        feat.getAvailableCompanions?.(ctx),
    );
}

export function getGrantedItems(selection: FeatSelection) {
    return getActiveFeatContexts(selection).flatMap(({ feat, ctx }) => {
        const id = feat.id;
        if (!id) {
            return [];
        }
        const grants = feat.getGrantedItems?.(ctx) ?? [];
        // A repeatable trait taken N times grants N copies, each with its own provenance
        // ("trait", "trait#2", ...) so each keeps its own configuration when hidden.
        const copies = selection.traits.includes(id as TraitId) ? ctx.rank : 1;
        return Array.from({ length: copies }, (_, index) =>
            grants.map(item => ({
                ...item,
                grantedBy: index === 0 ? id : `${id}#${index + 1}`,
            })),
        ).flat();
    });
}

/** `feats` says which perks and traits apply: the Stranger passes its own, not the player's. */
export function getWeaponEffects(
    character: Character,
    itemData: WeaponItem,
    attack: AttackContext,
    feats: FeatSelection = character,
) {
    const bonuses = collectActiveFeatValues(feats, (feat, ctx) =>
        feat.getWeaponEffects?.(ctx, character, itemData, attack),
    );
    return mergeWeaponEffects(itemData.EFFECTS, bonuses);
}

/** Qualities the feats add to the weapon for this attack, without those it already has. */
export function getAttackQualities(
    feats: FeatSelection,
    itemData: WeaponItem,
    attack: AttackContext,
): string[] {
    const qualities = collectActiveFeatValues(feats, (feat, ctx) =>
        feat.getAttackQualities?.(ctx, itemData, attack),
    );
    return [...new Set(qualities)].filter(quality => !itemData.QUALITIES.includes(quality));
}

/** Conditions offered for this roll, one per id, each with the feats that ask for it. */
export function getRollConditions(
    feats: FeatSelection,
    roll: RollConditionContext,
): (RollCondition & { sources: string[] })[] {
    const conditions = new Map<RollConditionId, RollCondition & { sources: string[] }>();
    for (const { feat, ctx } of getActiveFeatContexts(feats)) {
        for (const condition of feat.getRollConditions?.(ctx, roll) ?? []) {
            const known = conditions.get(condition.id);
            const sources = [...(known?.sources ?? []), ...(feat.id ? [feat.id] : [])];
            conditions.set(condition.id, { ...condition, ...known, sources });
        }
    }
    return [...conditions.values()];
}

/** Choosing a hit location makes the attack harder by 1 (Corebook, Attack), unless a feat says no. */
export function getHitLocationDifficulty(
    feats: FeatSelection,
    itemData: WeaponItem,
    attack: AttackContext,
): number {
    const { hitLocation } = attack;
    if (!hitLocation) {
        return 0;
    }
    return getActiveFeatContexts(feats).some(({ feat, ctx }) =>
        feat.ignoresHitLocationDifficulty?.(ctx, itemData, { ...attack, hitLocation }),
    )
        ? 0
        : 1;
}

export function getRollActions(character: Character) {
    return collectActiveFeatValues(character, (feat, ctx) => feat.getRollActions?.(ctx, character));
}

export function getFreeRerolls(
    character: Character,
    itemData?: WeaponItem,
    ctx?: RollContext,
): number {
    return sumActiveFeatModifiers(character, (feat, featCtx) =>
        feat.getFreeRerolls?.(featCtx, character, itemData, ctx),
    );
}

/** The feats that give free re-rolls on this roll, with how many each. */
export function getFreeRerollSources(
    character: Character,
    itemData?: WeaponItem,
    ctx?: RollContext,
): { id: string; count: number }[] {
    return getActiveFeatContexts(character).flatMap(({ feat, ctx: featCtx }) => {
        const count = feat.getFreeRerolls?.(featCtx, character, itemData, ctx) ?? 0;
        return feat.id && count > 0 ? [{ id: feat.id, count }] : [];
    });
}

/** SPECIAL with the standing changes of the active feats (Hoarder, Hot Blooded). */
export function applySpecialModifiers(
    special: SpecialMap,
    selection: FeatSelection,
    state: SpecialModifierState,
): SpecialMap {
    const modified = { ...special };
    const modifiers = collectActiveFeatValues(selection, (feat, ctx) =>
        feat.getSpecialModifiers?.(ctx, state),
    );
    for (const modifier of modifiers) {
        modified[modifier.special] = modifier.apply(
            modified[modifier.special],
            special[modifier.special],
        );
    }
    return modified;
}

/**
 * The SPECIAL of a roll. Additions come first (they are already in `effectiveSpecial`), "counts
 * as" values last: Adrenaline Rush makes STR 10 whatever Hoarder took away.
 */
export function getRollSpecial(
    character: Character,
    context: SpecialModifierContext = {},
): SpecialMap {
    const effectiveSpecial = { ...character.effectiveSpecial };
    const modifiers = collectActiveFeatValues(character, (feat, ctx) =>
        feat.getRollSpecialModifiers?.(ctx, character, context),
    );
    for (const modifier of modifiers) {
        effectiveSpecial[modifier.special] = modifier.apply(
            effectiveSpecial[modifier.special],
            character.effectiveSpecial[modifier.special],
        );
    }
    return effectiveSpecial;
}

export function getRollComplicationModifiers(
    character: Character,
    context: RollComplicationContext = {},
): Required<RollComplicationModifier> {
    const activeFeats = getActiveFeatContexts({
        ...character,
        traits: context.traits ?? character.traits,
    });
    return {
        thresholdDelta: activeFeats.reduce(
            (total, { feat, ctx }) =>
                total +
                (feat.getRollComplicationModifiers?.(ctx, character, context)?.thresholdDelta ?? 0),
            0,
        ),
    };
}

export function getPerkBlacklist(character: Character): PerkId[] {
    return collectActiveFeatValues(character, (feat, ctx) => feat.getBlacklistedPerks?.(ctx));
}

export function getLocationDRBonus(
    special: SpecialMap,
    items: CharacterItem[],
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
    context: LocationDRContext = { isEncumbered: false },
) {
    return getActiveFeatContexts({ perks, traits, origin }).reduce(
        (acc, { feat, ctx }) => {
            const bonus = feat.getLocationDRBonus?.(ctx, special, items, context);
            return {
                physical: acc.physical + (bonus?.physical ?? 0),
                energy: acc.energy + (bonus?.energy ?? 0),
                radiation: acc.radiation + (bonus?.radiation ?? 0),
            };
        },
        { physical: 0, energy: 0, radiation: 0 },
    );
}
