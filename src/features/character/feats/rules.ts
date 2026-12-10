import type { Character, CharacterItem, CompanionId } from '@/features/character/model/types.ts';
import type { PerkId } from './perks.ts';
import type { TraitId } from './traits.ts';
import type { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import type { SkillType } from '@/features/character/model/skills.ts';
import type { SpecialMap, SpecialType } from '@/features/character/model/special.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import type { BaseItem } from '@/features/item/types.ts';
import type { ApparelCategory } from '@/features/item/types.ts';
import { getActiveFeats } from './registry.ts';
import { mergeWeaponEffects } from './weaponEffectMerge.ts';
import type {
    FeatImplementation,
    FeatManualAction,
    FeatSelection,
    LocationDRContext,
    RollContext,
    RollComplicationContext,
    RollComplicationModifier,
    SpecialModifierContext,
    SpecialtySkillBonus,
    Toggleables,
} from './types.ts';

function sumActiveFeatModifiers(
    selection: FeatSelection,
    getModifier: (feat: FeatImplementation) => number | undefined,
): number {
    return getActiveFeats(selection).reduce((total, feat) => total + (getModifier(feat) ?? 0), 0);
}

function collectActiveFeatValues<T>(
    selection: FeatSelection,
    getValues: (feat: FeatImplementation) => T[] | undefined,
): T[] {
    return getActiveFeats(selection).flatMap(feat => getValues(feat) ?? []);
}

export function getManualActions(character: Character): Map<string, FeatManualAction> {
    const actions = new Map<string, FeatManualAction>();
    for (const feat of getActiveFeats(character)) {
        const action =
            typeof feat.manualAction === 'function'
                ? feat.manualAction(character)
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
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getSpecialtyPointsBonus?.(perks, traits),
    );
}

export function getMaxSpecialValueModifier(
    special: SpecialType,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getMaxSpecialValueModifier?.(special, perks, traits),
    );
}

export function getMinSpecialValueModifier(
    special: SpecialType,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getMinSpecialValueModifier?.(special, perks, traits),
    );
}

export function getSkillMaxValue(perks: PerkId[], traits: TraitId[], origin: Origin): number {
    return Math.min(
        origin.skillMaxValue,
        ...getActiveFeats({ perks, traits, origin })
            .map(feat => feat.getSkillMaxValue?.())
            .filter((value): value is number => value !== undefined),
    );
}

export function hasRadiationImmunity(perks: PerkId[], traits: TraitId[], origin?: Origin): boolean {
    return (
        origin?.hasRadiationImmunity === true ||
        getActiveFeats({ perks, traits, origin }).some(feat => feat.isRadiationImmune?.())
    );
}

export function hasPoisonImmunity(perks: PerkId[], traits: TraitId[], origin?: Origin): boolean {
    return (
        origin?.hasPoisonImmunity === true ||
        getActiveFeats({ perks, traits, origin }).some(feat => feat.isPoisonImmune?.())
    );
}

export function getWhitelistedSpecialties(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): SkillType[] {
    return collectActiveFeatValues({ perks, traits, origin }, feat =>
        feat.getWhitelistedSpecialties?.(),
    );
}

export function getAllowedApparelCategories(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): Set<string> | undefined {
    const restrictions = getActiveFeats({ perks, traits, origin })
        .map(feat => feat.getAllowedApparelCategories?.())
        .filter((categories): categories is ApparelCategory[] => categories !== undefined);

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
    return collectActiveFeatValues({ perks, traits, origin }, feat =>
        feat.getSpecialtySkillBonuses?.(perks, traits),
    );
}

export function getSkillMaxModifier(
    skillId: SkillType,
    isSpecialty: boolean,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getSkillMaxModifier?.(skillId, isSpecialty, perks, traits),
    );
}

export function getSkillPointsBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getSkillPointsBonus?.(perks, traits),
    );
}

export function getPerkSlotsBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getPerkSlotsBonus?.(perks, traits),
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

export function getBlacklistedSpecialties(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): SkillType[] {
    return collectActiveFeatValues({ perks, traits, origin }, feat =>
        feat.getBlacklistedSpecialties?.(),
    );
}

export function getSpecialAllocationPointsBonus(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getSpecialAllocationPointsBonus?.(perks, traits),
    );
}

export function getMaxLuckBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getMaxLuckBonus?.(perks, traits),
    );
}

export function getGroupApMaxBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat => feat.getGroupApMaxBonus?.());
}

export function getMaxHpBonus(
    special: SpecialMap,
    perks: PerkId[],
    traits: TraitId[] = [],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getMaxHpBonus?.(special, perks, traits),
    );
}

export function getPoisonResistance(
    level: number,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getPoisonResistance?.(level),
    );
}

export function getMaxWeightOverride(
    special: SpecialMap,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number | undefined {
    const overrides = getActiveFeats({ perks, traits, origin })
        .map(feat => feat.getMaxWeightOverride?.(special, perks, traits))
        .filter((value): value is number => value !== undefined);
    if (overrides.length > 1) {
        throw new Error('Multiple maximum carry weight overrides are active');
    }
    return overrides[0];
}

export function applyMaxWeightModifiers(
    currentMaxWeight: number,
    special: SpecialMap,
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): number {
    return getActiveFeats({ perks, traits, origin }).reduce(
        (weight, feat) => feat.modifyMaxWeight?.(weight, special, perks, traits) ?? weight,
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
    return getActiveFeats({ perks, traits, origin }).reduce(
        (multiplier, feat) =>
            multiplier * (feat.getItemWeightMultiplier?.(itemData, perks, traits, equipped) ?? 1),
        1,
    );
}

export function getWeaponItemEffects(
    itemData: WeaponItem,
    perks: PerkId[],
    inventoryItems: CharacterItem[] = [],
): string[] {
    return collectActiveFeatValues({ perks, traits: [] }, feat =>
        feat.getWeaponItemEffects?.(itemData, perks, inventoryItems),
    );
}

export function getMeleeDamageBonus(perks: PerkId[], traits: TraitId[], origin?: Origin): number {
    return sumActiveFeatModifiers({ perks, traits, origin }, feat =>
        feat.getMeleeDamageBonus?.(perks, traits),
    );
}

export function getDamageRatingBonus(
    character: Character,
    item: CharacterItem,
    itemData: WeaponItem,
    isSneakAttack?: boolean,
): number {
    return sumActiveFeatModifiers(character, feat =>
        feat.getDamageRatingBonus?.(character, item, itemData, isSneakAttack),
    );
}

export function getFireRateBonus(character: Character, itemData: WeaponItem): number {
    return sumActiveFeatModifiers(character, feat => feat.getFireRateBonus?.(character, itemData));
}

export function getAvailableCompanions(
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
): CompanionId[] {
    return collectActiveFeatValues({ perks, traits, origin }, feat =>
        feat.getAvailableCompanions?.(),
    );
}

export function getGrantedItems(selection: FeatSelection) {
    return getActiveFeats(selection).flatMap(feat => {
        const id = feat.id;
        if (!id) {
            return [];
        }
        const grants = feat.getGrantedItems?.(selection) ?? [];
        // A repeatable trait taken N times grants N copies, each with its own provenance
        // ("trait", "trait#2", ...) so each keeps its own configuration when hidden.
        const copies = Math.max(1, selection.traits.filter(trait => trait === id).length);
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
    isAiming: boolean,
    feats: FeatSelection = character,
) {
    const bonuses = collectActiveFeatValues(feats, feat =>
        feat.getWeaponEffects?.(character, itemData, isAiming),
    );
    return mergeWeaponEffects(itemData.EFFECTS, bonuses);
}

export function getRollActions(character: Character) {
    return collectActiveFeatValues(character, feat => feat.getRollActions?.(character));
}

export function getFreeRerolls(
    character: Character,
    itemData?: WeaponItem,
    ctx?: RollContext,
): number {
    return sumActiveFeatModifiers(character, feat =>
        feat.getFreeRerolls?.(character, itemData, ctx),
    );
}

/** The feats that give free re-rolls on this roll, with how many each. */
export function getFreeRerollSources(
    character: Character,
    itemData?: WeaponItem,
    ctx?: RollContext,
): { id: string; count: number }[] {
    return getActiveFeats(character).flatMap(feat => {
        const count = feat.getFreeRerolls?.(character, itemData, ctx) ?? 0;
        return feat.id && count > 0 ? [{ id: feat.id, count }] : [];
    });
}

export function getRollSpecial(
    character: Character,
    context: SpecialModifierContext = {},
): SpecialMap {
    const effectiveSpecial = { ...character.special };
    const modifiers = collectActiveFeatValues(character, feat =>
        feat.getRollSpecialModifiers?.(character, context),
    );

    // TODO define precedence between replacement and additive SPECIAL modifiers.
    for (const modifier of modifiers) {
        const baseValue = character.special[modifier.special];
        const currentValue = effectiveSpecial[modifier.special];
        effectiveSpecial[modifier.special] = modifier.apply(currentValue, baseValue);
    }
    return effectiveSpecial;
}

export function getRollComplicationModifiers(
    character: Character,
    context: RollComplicationContext = {},
): Required<RollComplicationModifier> {
    const activeFeats = getActiveFeats({
        ...character,
        traits: context.traits ?? character.traits,
    });
    // Range changes and explicit complication faces remain separate rule concepts.
    return activeFeats.reduce<Required<RollComplicationModifier>>(
        (acc, feat) => {
            const modifier = feat.getRollComplicationModifiers?.(character, context);
            return {
                thresholdDelta: acc.thresholdDelta + (modifier?.thresholdDelta ?? 0),
                additionalThresholds: [
                    ...acc.additionalThresholds,
                    ...(modifier?.additionalThresholds ?? []),
                ],
            };
        },
        { thresholdDelta: 0, additionalThresholds: [] },
    );
}

export function getRollToggleables(character: Character, itemData: WeaponItem): Toggleables {
    return getActiveFeats(character).reduce<Toggleables>((acc, feat) => {
        const locations = feat.getRollToggleables?.(character, itemData)?.hitLocation;
        if (locations) {
            acc.hitLocation = [...(acc.hitLocation ?? []), ...locations];
        }
        return acc;
    }, {});
}

export function getPerkBlacklist(character: Character): PerkId[] {
    return collectActiveFeatValues(character, feat => feat.getBlacklistedPerks?.());
}

export function getLocationDRBonus(
    special: SpecialMap,
    items: CharacterItem[],
    perks: PerkId[],
    traits: TraitId[],
    origin?: Origin,
    context: LocationDRContext = { isEncumbered: false },
) {
    return getActiveFeats({ perks, traits, origin }).reduce(
        (acc, feat) => {
            const bonus = feat.getLocationDRBonus?.(special, items, perks, traits, context);
            return {
                physical: acc.physical + (bonus?.physical ?? 0),
                energy: acc.energy + (bonus?.energy ?? 0),
                radiation: acc.radiation + (bonus?.radiation ?? 0),
            };
        },
        { physical: 0, energy: 0, radiation: 0 },
    );
}
