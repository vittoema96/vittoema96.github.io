import {
    getWeaponAmmoCount,
    getWeaponAmmoPerShot,
    hasEnoughAmmo,
} from '@/features/character/calculations/inventory.ts';
import {
    getModifiedItemData,
    getSkillForWeaponCategory,
    getSpecialForWeaponCategory,
} from '@/features/character/calculations/equipment.ts';
import { Character, CharacterItem } from '@/features/character/model/types.ts';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useMemo } from 'react';
import { isCloseCombat, isType } from '@/features/item/utils.ts';
import {
    getDamageRatingBonus,
    getFireRateBonus,
    getRollSpecial,
} from '@/features/character/feats/rules';
import type { RollerType } from '@/features/character/model/types.ts';

/** Everything a weapon card or attack roll shows for a weapon, or null if it is not a weapon. */
export function getWeaponStats(
    character: Character,
    characterItem: CharacterItem,
    isSneakAttack?: boolean,
    roller?: RollerType,
) {
    // The Mysterious Stranger's profile has no perks, traits or origin: its damage is its
    // weapon's own (mods included), never the player's perks or bonuses.
    const isStranger = roller === 'mysteriousStranger';
    const perks = isStranger ? [] : character.perks;
    const activeEffects = isStranger ? [] : character.activeEffects;
    const itemData = getModifiedItemData(characterItem, perks, character.items, activeEffects);

    if (!isType(itemData, 'weapon')) {
        return null;
    }

    const weaponSkill = getSkillForWeaponCategory(itemData.CATEGORY);
    const effectiveSpecial = getRollSpecial(character, {
        usingItem: itemData,
        skillId: weaponSkill,
    });
    const skillValue = character.skills[weaponSkill];
    const specialValue = effectiveSpecial[getSpecialForWeaponCategory(itemData.CATEGORY)];
    const targetNumber = specialValue + skillValue;

    const critThreshold = character.specialties.includes(weaponSkill) ? Math.max(skillValue, 1) : 1;

    // Damage
    const meleeDamageBonus = isCloseCombat(itemData.CATEGORY) ? character.meleeDamage : 0;
    const damageBonus = isStranger
        ? 0
        : getDamageRatingBonus(character, characterItem, itemData, isSneakAttack) +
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
) {
    const { character } = useCharacter();
    return useMemo(
        () => getWeaponStats(character, characterItem, isSneakAttack, roller),
        [character, characterItem, isSneakAttack, roller],
    );
}
