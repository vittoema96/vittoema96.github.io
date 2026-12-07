import { useTranslation } from 'react-i18next';
import Tag from '@/shared/ui/Tag.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useLongPress } from '@/shared/hooks/useLongPress.ts';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import { ADDICTION_EFFECT_PREFIX, ADDICTION_IDS } from '@/features/character/model/addictions.ts';
import { CharacterItem } from '@/features/character/model/types.ts';
import { getModifiedItemData } from '@/features/character/calculations/equipment.ts';
import { formatWeight } from '@/shared/utils/weight.ts';
import { useWeightUnit } from '@/app/settings/useWeightUnit.ts';
import './ActiveEffectsDisplay.css';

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

/** "Addicted (Buffout)": the effect name, then its value in brackets. */
function formatCharacterEffect(effect: string, t: (key: string) => string) {
    const [effectId = effect, value] = effect.split(':');
    return [t(effectId), value && `(${t(value)})`].filter(Boolean).join(' ');
}

/**
 * A character effect set by hand (an addiction). Tap shows the tooltip, like every tag: for an
 * addiction, its own symptoms. Long press asks to remove it.
 */
function CharacterEffectTag({
    effect,
    canRemove,
}: Readonly<{ effect: string; canRemove: boolean }>) {
    const { t } = useTranslation();
    const { updateCharacter } = useCharacter();
    const { showConfirm } = usePopup();
    const longPressed = useRef(false);
    const [effectId = effect, value = ''] = effect.split(':');

    const longPress = useLongPress(() => {
        if (!canRemove) {
            return;
        }
        longPressed.current = true;
        showConfirm(
            t('removeAddictionConfirm', { name: t(value) }),
            () =>
                updateCharacter(prev => ({
                    activeEffects: prev.activeEffects.filter(active => active !== effect),
                })),
            { danger: true },
        );
    });

    return (
        <Tag
            tooltipId={
                effect.startsWith(ADDICTION_EFFECT_PREFIX)
                    ? `${value}Description`
                    : `${effectId}Description`
            }
            isMod
            {...longPress}
            onPointerDownCapture={() => {
                longPressed.current = false;
            }}
            onContextMenu={event => event.preventDefault()}
            onClick={event => {
                // The click that ends a long press must not also open the tooltip
                if (longPressed.current) {
                    longPressed.current = false;
                    event.stopPropagation();
                }
            }}
        >
            {formatCharacterEffect(effect, t)}
        </Tag>
    );
}

/**
 * Active effects: global effects of the equipped armor (not the local ones of a single piece),
 * encumbrance and the character's own effects (addictions). With `canAddEffects` (STAT tab) a
 * "+" next to the box label opens the add popup.
 */
export default function ActiveEffectsDisplay({
    canAddEffects = false,
}: Readonly<{ canAddEffects?: boolean }>) {
    const { t } = useTranslation();
    const { character, readOnly } = useCharacter();
    const { showAddItemPopup } = usePopup();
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

    const showAddButton = canAddEffects && !readOnly;
    const hasCharacterEffects = character.activeEffects.length > 0;
    if (countedEffects.size === 0 && !encumbrance && !hasCharacterEffects && !showAddButton) {
        return null;
    }

    const isEmpty = countedEffects.size === 0 && !encumbrance && !hasCharacterEffects;

    return (
        <div className={`equipped-armor-effects${isEmpty ? ' equipped-armor-effects--empty' : ''}`}>
            <div className="section-label-title">
                ▸ {t('activeEffects')}
                {showAddButton && (
                    <button
                        type="button"
                        className="equipped-armor-effects__add"
                        aria-label={t('addAddiction')}
                        onClick={() => showAddItemPopup({ itemType: 'addiction' })}
                    >
                        +
                    </button>
                )}
            </div>
            <div className="equipped-armor-effects__list" hidden={isEmpty}>
                {encumbrance && (
                    <Tag
                        tooltipId={
                            encumbrance.cannotMove
                                ? 'encumbranceDoubleDescription'
                                : 'encumbranceDescription'
                        }
                        color={
                            encumbrance.cannotMove ? 'var(--failure-color)' : 'var(--warning-color)'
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
                {character.activeEffects.map(effect => (
                    <CharacterEffectTag key={effect} effect={effect} canRemove={!readOnly} />
                ))}
            </div>
        </div>
    );
}

/** Body of the add popup for addictions: pick the substance, its symptoms show below. */
export function AddAddictionContent({
    setIsFormValid,
    setOnConfirmCallback,
}: Readonly<{
    setIsFormValid: (valid: boolean) => void;
    setOnConfirmCallback: (callback: () => void) => void;
}>) {
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();

    // Addictions not taken yet, by name
    const options = useMemo(
        () =>
            ADDICTION_IDS.filter(
                id => !character.activeEffects.includes(ADDICTION_EFFECT_PREFIX + id),
            ).toSorted((a, b) => t(a).localeCompare(t(b))),
        [character.activeEffects, t],
    );
    const [selectedId, setSelectedId] = useState<string | undefined>(() => options[0]);

    useEffect(() => {
        setIsFormValid(!!selectedId);
        if (!selectedId) {
            return;
        }
        const effect = ADDICTION_EFFECT_PREFIX + selectedId;
        setOnConfirmCallback(() => () => {
            updateCharacter(prev =>
                prev.activeEffects.includes(effect)
                    ? {}
                    : { activeEffects: [...prev.activeEffects, effect] },
            );
        });
    }, [selectedId, setIsFormValid, setOnConfirmCallback, updateCharacter]);

    return (
        <>
            <FormGrid>
                <Field label={t('substance')} htmlFor="add-addiction-pick">
                    <select
                        id="add-addiction-pick"
                        value={selectedId ?? ''}
                        onChange={event => setSelectedId(event.target.value)}
                    >
                        {options.map(id => (
                            <option key={id} value={id}>
                                {t(id)}
                            </option>
                        ))}
                    </select>
                </Field>
            </FormGrid>
            {selectedId && <p className="no-margin">{t(`${selectedId}Description`)}</p>}
        </>
    );
}
