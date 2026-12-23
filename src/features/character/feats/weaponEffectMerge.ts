export interface WeaponEffect {
    effect: string;
    level?: number | undefined;
    bonus?: number | undefined;
}

/**
 * Adds the bonus effects to the weapon's. A ranked effect (Piercing) always has its rank
 * (`effectPiercing:1`) and ranks add up; any other effect has none, and gaining it twice changes
 * nothing.
 */
export function mergeWeaponEffects(
    effects: readonly string[],
    bonusEffects: readonly string[],
): WeaponEffect[] {
    const effectsDict: Record<string, WeaponEffect> = {};

    for (const entry of effects) {
        const [effect, rawLevel] = entry.split(':');
        if (!effect) {
            continue;
        }

        const level = rawLevel ? Number.parseInt(rawLevel, 10) || 1 : undefined;
        effectsDict[effect] = {
            effect,
            ...(level ? { level, bonus: 0 } : {}),
        };
    }

    for (const entry of bonusEffects) {
        const [effect, rawLevel] = entry.split(':');
        if (!effect) {
            continue;
        }

        const level = rawLevel ? Number.parseInt(rawLevel, 10) || 1 : undefined;
        const existing = effectsDict[effect];
        if (!existing) {
            effectsDict[effect] = {
                effect,
                ...(level ? { level: 0, bonus: level } : {}),
            };
        } else if (level) {
            existing.bonus = (existing.bonus ?? 0) + level;
        }
    }

    return Object.values(effectsDict);
}
