import {
    getWeaponAmmoCount,
    getWeaponAmmoPerShot,
    hasEnoughAmmo,
} from '@/features/character/calculations/inventory.ts';
import {
    getModifiedItemData,
    getSkillForWeaponCategory,
    getSpecialForWeapon,
} from '@/features/character/calculations/equipment.ts';
import { Character, CharacterItem } from '@/features/character/model/types.ts';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useMemo } from 'react';
import { isCloseCombat, isType } from '@/features/item/utils.ts';
import { getStrengthMeleeDamage } from '@/features/character/calculations/meleeDamage.ts';
import {
    getDamageRatingBonus,
    getFireRateBonus,
    getRollSpecial,
} from '@/features/character/feats/rules.ts';
import type { RollConditionId } from '@/features/character/feats/types.ts';
import type { RollerType } from '@/features/character/model/types.ts';
import { getSpecialFromSkillCompanion } from '@/features/character/model/companion.ts';
import { getCompanionAttackSkill } from '@/features/character/companions.ts';

/** Everything a weapon card or attack roll shows for a weapon, or null if it is not a weapon. */
export function getWeaponStats(
    character: Character,
    characterItem: CharacterItem,
    isSneakAttack?: boolean,
    roller?: RollerType,
    conditions?: readonly RollConditionId[],
) {
    // The Mysterious Stranger and the companion have no perks, traits or origin of the player:
    // their damage is their weapon's own (mods included), never the player's perks or bonuses.
    const companion = roller === 'companion' ? character.companion : undefined;
    const isStranger = roller === 'mysteriousStranger' || companion !== undefined;
    const perks = isStranger ? [] : character.perks;
    const activeEffects = isStranger ? [] : character.activeEffects;
    const itemData = getModifiedItemData(characterItem, perks, character.items, activeEffects);

    if (!isType(itemData, 'weapon')) {
        return null;
    }

    if (companion) {
        // The companion rolls its own BODY/MIND + skill: the skill its type gives the attack
        const skill = getCompanionAttackSkill(companion, itemData);
        return {
            itemData,
            targetNumber:
                companion.special[getSpecialFromSkillCompanion(skill)] + companion.skills[skill],
            critThreshold: 1,
            damageBonus: 0,
            fireRateBonus: 0,
            // Companion attacks use no ammo (like weapons without one)
            ammoCount: Infinity,
            hasAmmo: true,
            ammoPerShot: 0,
            legendaryMods: characterItem.mods.filter(m => m.startsWith('legendary')),
        };
    }

    const weaponSkill = getSkillForWeaponCategory(itemData.CATEGORY);
    const effectiveSpecial = getRollSpecial(character, {
        usingItem: itemData,
        skillId: weaponSkill,
    });
    const skillValue = character.skills[weaponSkill];
    const specialValue = effectiveSpecial[getSpecialForWeapon(itemData)];
    const targetNumber = specialValue + skillValue;

    const critThreshold = character.specialties.includes(weaponSkill) ? Math.max(skillValue, 1) : 1;

    // Damage
    // A melee attack uses the STR of the roll (Adrenaline Rush counts it as 10)
    const meleeDamageBonus = isCloseCombat(itemData.CATEGORY)
        ? character.meleeDamage +
          getStrengthMeleeDamage(effectiveSpecial.strength) -
          getStrengthMeleeDamage(character.effectiveSpecial.strength)
        : 0;
    const damageBonus = isStranger
        ? 0
        : getDamageRatingBonus(character, characterItem, itemData, isSneakAttack, conditions) +
          meleeDamageBonus;

    // Fire Rate
    const fireRateBonus = getFireRateBonus(character, itemData);

    // Ammo
    const ammoPerShot = getWeaponAmmoPerShot(itemData);
    const ammoCount = getWeaponAmmoCount(itemData, character, characterItem);
    const hasAmmo = hasEnoughAmmo(itemData, character, characterItem);

    return {
        itemData,
        targetNumber,
        critThreshold,
        damageBonus,
        fireRateBonus,
        ammoCount,
        hasAmmo,
        ammoPerShot,
        legendaryMods: characterItem.mods.filter(m => m.startsWith('legendary')),
    };
}

export type WeaponStats = NonNullable<ReturnType<typeof getWeaponStats>>;

export function useWeaponStats(
    characterItem: CharacterItem,
    isSneakAttack?: boolean,
    roller?: RollerType,
    conditions?: readonly RollConditionId[],
) {
    const { character } = useCharacter();
    return useMemo(
        () => getWeaponStats(character, characterItem, isSneakAttack, roller, conditions),
        [character, characterItem, isSneakAttack, roller, conditions],
    );
}
