import { Character, RawCharacter } from '@/features/character/model/types.ts';
import { SkillType } from '@/features/character/model/skills.ts';
import { calculateSkills, calculateSkillPoints } from '@/features/character/calculations/skills.ts';
import { getFeatSelection } from '@/features/character/feats/featSelection.ts';
import { calculateSpecialties, calculateSpecialtyPoints } from './specialties.ts';
import { calculateCurrentWeight, calculateEncumbrance, calculateMaxWeight } from './weight.ts';
import { calculateDamageResistances } from './damageResistance.ts';
import { getHpModel } from './hp.ts';
import { calculateMaxLuck } from './luck.ts';
import { calculateMeleeDamage } from './meleeDamage.ts';
import {
    applySpecialModifiers,
    getAvailableCompanions,
    getPoisonResistance,
    hasPoisonImmunity,
} from '@/features/character/feats/rules.ts';
import { createDefaultCompanion, withTypeDefaults } from '@/features/character/companions.ts';
import {
    calculateSpecialPoints,
    getSpecialInUse,
} from '@/features/character/calculations/special.ts';
import { getMaxImplants } from '@/features/character/implants.ts';
import { getInventory } from '@/features/character/calculations/inventory.ts';
import { getPowerArmorState } from '@/features/item/powerArmor.ts';

export function calculateCharacter(raw: RawCharacter): Character {
    // TODO init exchange rates
    const level = raw.level;
    const exchangeRates = raw.exchangeRates;

    const { origin, perks, traits } = getFeatSelection(raw);

    const specialties: SkillType[] = calculateSpecialties(raw, origin, traits);

    // SPECIAL with implants and the worn Power Armor's STR; the allocation points count the saved
    // (allocated) values
    const special = getSpecialInUse(raw);
    const skills = calculateSkills(raw, specialties, origin, perks, traits);
    const skillPoints = calculateSkillPoints(
        special,
        skills,
        specialties,
        level,
        perks,
        traits,
        origin,
    );
    const specialPoints = calculateSpecialPoints(raw.special, origin, perks, traits);
    const specialtyPoints = calculateSpecialtyPoints(specialties, origin, perks, traits);

    const maxHpBonus = raw.maxHpBonus ?? 0;
    const { items, displayItems } = getInventory(raw.items, { origin, perks, traits });
    const activeCharacter = { ...raw, items };
    const currentWeight = calculateCurrentWeight(activeCharacter, origin, perks, traits);

    // Standing changes to SPECIAL. The ones that depend on HP (Hot Blooded) come second: they need
    // the max HP the others leave.
    const selection = { origin, perks, traits };
    const hpSpecial = applySpecialModifiers(special, selection, { currentWeight });
    const { baseMaxHp, maxHp, rads, effectiveMaxHp, currentHp } = getHpModel(
        raw,
        selection,
        hpSpecial,
    );
    const effectiveSpecial = applySpecialModifiers(special, selection, {
        currentWeight,
        hp: { currentHp, maxHp },
    });

    const maxLuck = calculateMaxLuck(effectiveSpecial, perks, traits, origin);

    const currentLuck = Math.min(raw.currentLuck ?? maxLuck, maxLuck);
    const defense = effectiveSpecial.agility < 9 ? 1 : 2;
    const meleeDamage = calculateMeleeDamage(effectiveSpecial, traits, perks, origin);

    const availableCompanions = getAvailableCompanions(perks, traits, origin);
    const companions = availableCompanions.reduce<typeof raw.companions>((acc, c) => {
        const saved = raw.companions[c];
        if (saved) {
            acc[c] = withTypeDefaults(saved);
        }
        return acc;
    }, {});

    const activeId = raw.activeCompanionId;
    const targetId =
        activeId && availableCompanions.includes(activeId) ? activeId : availableCompanions[0];
    const companion = targetId
        ? (companions[targetId] ?? createDefaultCompanion(targetId))
        : undefined;

    const maxWeight = calculateMaxWeight(activeCharacter, origin, perks, traits, effectiveSpecial);
    const encumbrance = calculateEncumbrance(currentWeight, maxWeight);
    const initiative = encumbrance?.cannotMove
        ? 0
        : effectiveSpecial.agility +
          effectiveSpecial.perception -
          (encumbrance?.initiativePenalty ?? 0);
    const locationsDR = calculateDamageResistances(
        effectiveSpecial,
        items,
        origin,
        perks,
        traits,
        encumbrance !== null,
        raw.implants,
    );

    return {
        // Passthrough (with defaults) values
        name: raw.name,
        background: raw.background,
        currentHp,
        rads,
        currentLuck,
        caps: raw.caps,
        ncrDollars: raw.ncrDollars,
        legionDenarius: raw.legionDenarius,
        prewarMoney: raw.prewarMoney,
        exchangeRates,
        items: displayItems,
        customItems: raw.customItems,
        level,
        traits,
        perks,
        unlockedRarePerks: raw.unlockedRarePerks,
        implants: raw.implants,
        activeEffects: raw.activeEffects,
        injuries: raw.injuries,
        maxImplants: getMaxImplants(raw.special.endurance),
        mapCodes: raw.mapCodes,
        companion,
        companions,

        // Calculated values
        origin,
        baseMaxHp,
        maxHp,
        effectiveMaxHp,
        maxHpBonus,
        maxLuck,
        // Infinity when immune, as the companions' poison DR
        poisonResistance: hasPoisonImmunity(perks, traits, origin)
            ? Infinity
            : getPoisonResistance(level, perks, traits, origin),
        maxWeight,
        currentWeight,
        encumbrance,

        special,
        effectiveSpecial,
        specialPoints,
        skills,
        skillPoints,
        specialties,
        specialtyPoints,

        defense,
        initiative,
        meleeDamage,
        locationsDR,
        powerArmor: getPowerArmorState(items),
    };
}
