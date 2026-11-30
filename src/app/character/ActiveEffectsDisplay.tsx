import { useTranslation } from 'react-i18next';
import Tag from '@/shared/ui/Tag.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useMemo } from 'react';
import { CharacterItem } from '@/features/character/model/types.ts';
import { getModifiedItemData } from '@/features/character/calculations/equipment.ts';
import { formatWeight } from '@/shared/utils/weight.ts';
import { useWeightUnit } from '@/app/settings/useWeightUnit.ts';

const GLOBAL_EFFECTS = new Set([
    'effectShadowed',
    'effectBalanced',
    'effectMuffled',
    'effectStealthReroll',
    'effectStunResistance',
    'effectChemDuration',
    'effectSpecialReroll',
]);

function getGlobalEffects(item: CharacterItem): string[] {
    const itemData = getModifiedItemData(item);
    const effects =
        itemData?.EFFECTS.filter(effect => GLOBAL_EFFECTS.has(effect.split(':')[0] ?? '')) ?? [];

    return effects.flatMap(effect => {
        const effectId = effect.split(':')[0];
        const isShadowedTorso =
            effectId === 'effectShadowed' &&
            itemData?.TYPE === 'apparel' &&
            itemData.LOCATIONS_COVERED.includes('torso');

        return isShadowedTorso ? [effect, effect] : [effect];
    });
}

/**
 * Component to display active effects from equipped armor
 * Shows only GLOBAL effects that affect the character as a whole
 * (not local effects that only affect individual armor pieces)
 */
export default function ActiveEffectsDisplay() {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const weightUnit = useWeightUnit();
    const encumbrance = character.encumbrance;
    const excessWeight = character.currentWeight - character.maxWeight;
    const encumbranceThreshold =
        excessWeight >= 25 ? formatWeight(Math.floor(excessWeight / 25) * 25, weightUnit) : null;

    const countedEffects = useMemo(() => {
        const effects = new Map<string, number>();

        character.items
            .filter(item => item.equipped)
            .flatMap(getGlobalEffects)
            .forEach(effect => {
                effects.set(effect, (effects.get(effect) ?? 0) + 1);
            });

        return effects;
    }, [character.items]);

    if (countedEffects.size === 0 && !encumbrance) {
        return null;
    }

    return (
        <div className="equipped-armor-effects section-label">
            <div className="equipped-armor-effects__list">
                {encumbrance && (
                    <Tag
                        tooltipId={
                            encumbrance.cannotMove
                                ? 'encumbranceDoubleDescription'
                                : 'encumbranceDescription'
                        }
                        color={
                            encumbrance.cannotMove
                                ? 'var(--failure-color)'
                                : 'var(--warning-color)'
                        }
                    >
                        {encumbrance.cannotMove
                            ? t('encumbrance')
                            : encumbranceThreshold
                              ? t('encumbranceThreshold', {
                                    weight: encumbranceThreshold,
                                    unit: weightUnit,
                                })
                              : t('encumbrance')}
                    </Tag>
                )}
                {Array.from(countedEffects.entries()).map(([effect, count]) => {
                    const [effectId = effect, ...valueParts] = effect.split(':');
                    const effectValue = valueParts.map(value => t(value)).join(': ');
                    const displayText = [
                        t(effectId),
                        effectValue && `(${effectValue})`,
                        count > 1 && `×${count}`,
                    ]
                        .filter(Boolean)
                        .join(' ');

                    return (
                        <Tag key={effect} tooltipId={`${effectId}Description`} isMod>
                            {displayText}
                        </Tag>
                    );
                })}
            </div>
        </div>
    );
}
