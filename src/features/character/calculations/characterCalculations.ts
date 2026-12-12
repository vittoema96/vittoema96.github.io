import { Character, RawCharacter } from '@/features/character/model/types.ts';
import { getOriginById } from '@/features/character/origins/registry';
import { SkillType } from '@/features/character/model/skills.ts';
import { calculateSkills, calculateSkillPoints } from '@/features/character/calculations/skills.ts';
import { TraitId, calculateTraits } from '@/features/character/feats/traits.ts';
import { PerkId, calculatePerks } from '@/features/character/feats/perks.ts';
import { calculateSpecialties, calculateSpecialtyPoints } from './specialties.ts';
import { calculateCurrentWeight, calculateEncumbrance, calculateMaxWeight } from './weight.ts';
import { calculateDamageResistances } from './damageResistance.ts';
import { getHpModel } from './hp.ts';
import { calculateMaxLuck } from './luck.ts';
import { calculateMeleeDamage } from './meleeDamage.ts';
import { getAvailableCompanions, getPoisonResistance } from '@/features/character/feats/rules';
import { createDefaultCompanion } from '@/features/character/companions.ts';
import { calculateSpecialPoints } from '@/features/character/calculations/special.ts';
import { getEffectiveSpecial, getMaxImplants } from '@/features/character/implants.ts';
import { getInventory } from '@/features/character/calculations/inventory.ts';

export function calculateCharacter(raw: RawCharacter): Character {
    // TODO init exchange rates
    const level = raw.level;
    const exchangeRates = raw.exchangeRates;

    const origin = getOriginById(raw.origin);
    const traits: TraitId[] = calculateTraits(raw, origin);
    const perks: PerkId[] = calculatePerks(raw);

    const specialties: SkillType[] = calculateSpecialties(raw, origin, traits);

    // SPECIAL with implants; the allocation points count the saved (allocated) values
    const special = getEffectiveSpecial(raw.special, raw.implants);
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
    const { baseMaxHp, maxHp, rads, effectiveMaxHp, currentHp } = getHpModel(raw, {
        origin,
        perks,
        traits,
    });

    const maxLuck = calculateMaxLuck(special, perks, traits, origin);

    const currentLuck = Math.min(raw.currentLuck ?? maxLuck, maxLuck);
    const defense = special.agility < 9 ? 1 : 2;
    const meleeDamage = calculateMeleeDamage(special, traits, perks, origin);

    const availableCompanions = getAvailableCompanions(perks, traits, origin);
    const companions = availableCompanions.reduce<typeof raw.companions>((acc, c) => {
        if (raw.companions[c]) {
            acc[c] = raw.companions[c];
        }
        return acc;
    }, {});

    const activeId = raw.activeCompanionId;
    const targetId =
        activeId && availableCompanions.includes(activeId) ? activeId : availableCompanions[0];
    const companion = targetId
        ? (companions[targetId] ?? createDefaultCompanion(targetId))
        : undefined;

    const { items, displayItems } = getInventory(raw.items, { origin, perks, traits });

    const activeCharacter = { ...raw, items };
    const maxWeight = calculateMaxWeight(activeCharacter, origin, perks, traits);
    const currentWeight = calculateCurrentWeight(activeCharacter, origin, perks, traits);
    const encumbrance = calculateEncumbrance(currentWeight, maxWeight);
    const initiative = encumbrance?.cannotMove
        ? 0
        : special.agility + special.perception - (encumbrance?.initiativePenalty ?? 0);
    const locationsDR = calculateDamageResistances(
        special,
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
        poisonResistance: getPoisonResistance(level, perks, traits, origin),
        maxWeight,
        currentWeight,
        encumbrance,

        special,
        specialPoints,
        skills,
        skillPoints,
        specialties,
        specialtyPoints,

        defense,
        initiative,
        meleeDamage,
        locationsDR,
    };
}
