import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';
import SubTabs from '@/shared/ui/SubTabs.tsx';
import Tag from '@/shared/ui/Tag.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { AddItemFromListContent } from '@/app/inventory/AddItemPopup.tsx';
import type { CharacterItem } from '@/features/character/model/types.ts';
import {
    DAMAGE_TYPES,
    WEAPON_CATEGORIES,
    type DamageType,
    type WeaponCategory,
} from '@/features/item/types.ts';
import {
    CUSTOM_WEAPON_EFFECTS,
    parseEffect,
    type CustomNpcWeapon,
} from '@/features/overseer/npc.ts';
import { useCombatLibrary } from '@/app/overseer/combat/useCombatLibrary.ts';

export interface ArsenalWeaponPopupProps {
    /** Edits this custom weapon of the arsenal instead of adding. */
    edit?: { key: string; custom: CustomNpcWeapon } | undefined;
    onClose: () => void;
}

const EMPTY_CUSTOM: CustomNpcWeapon = {
    name: '',
    category: 'unarmed',
    damage: 3,
    damageType: 'physical',
    fireRate: 0,
    effects: [],
};

/**
 * Adds a weapon to the arsenal, as the inventory's add popup does: a database weapon (type,
 * rarity, card and mods; no quantity) or a made-up one (creature attacks, unique guns). With
 * `edit` it changes a custom one.
 */
/** The arsenal sells nothing: the list's buy action stays unset. */
const noBuy = () => {};

function ArsenalWeaponPopup({ edit, onClose }: Readonly<ArsenalWeaponPopupProps>) {
    const { t } = useTranslation();
    const { showAlert } = usePopup();
    const addWeapon = useCombatLibrary(state => state.addWeapon);
    const addCustomWeapon = useCombatLibrary(state => state.addCustomWeapon);
    const updateCustomWeapon = useCombatLibrary(state => state.updateCustomWeapon);
    const [isCustomMode, setIsCustomMode] = useState(Boolean(edit));
    const [custom, setCustom] = useState<CustomNpcWeapon>(edit?.custom ?? EMPTY_CUSTOM);
    const [isPickValid, setIsPickValid] = useState(false);
    const [onPickConfirm, setOnPickConfirm] = useState<() => void>(() => () => {});

    // Stable: the list registers its confirm again whenever this changes
    const pickWeapon = useCallback(
        (item: CharacterItem) => {
            if (!addWeapon(item.id, item.mods)) {
                showAlert(t('combatAlreadyInArsenal'));
            }
        },
        [addWeapon, showAlert, t],
    );

    const update = (patch: Partial<CustomNpcWeapon>) => setCustom(prev => ({ ...prev, ...patch }));
    const toggleEffect = (effect: string) =>
        setCustom(prev => ({
            ...prev,
            effects: prev.effects.includes(effect)
                ? prev.effects.filter(e => e !== effect)
                : [...prev.effects, effect],
        }));
    const setEffectRating = (effect: string, rating: number) =>
        setCustom(prev => ({
            ...prev,
            effects: prev.effects.map(e =>
                parseEffect(e).effect === effect ? `${effect}:${rating}` : e,
            ),
        }));

    const saveCustom = () => {
        const next = { ...custom, name: custom.name.trim() };
        if (edit) {
            updateCustomWeapon(edit.key, next);
        } else {
            addCustomWeapon(next);
        }
    };

    return (
        <BasePopup
            title={edit ? 'combatEditWeapon' : 'combatAddWeapon'}
            onClose={onClose}
            size="wide"
            onConfirm={() => {
                if (isCustomMode) {
                    saveCustom();
                } else {
                    onPickConfirm();
                }
                onClose();
            }}
            confirmDisabled={isCustomMode ? !custom.name.trim() : !isPickValid}
        >
            {!edit && (
                <SubTabs
                    tabs={[
                        { id: 'list', label: t('backToList') },
                        { id: 'custom', label: t('customTab') },
                    ]}
                    active={isCustomMode ? 'custom' : 'list'}
                    onSelect={tab => setIsCustomMode(tab === 'custom')}
                />
            )}

            {isCustomMode ? (
                <>
                    <FormGrid>
                        <Field label={t('name')} htmlFor="custom-weapon-name">
                            <input
                                id="custom-weapon-name"
                                type="text"
                                maxLength={40}
                                value={custom.name}
                                onChange={e => update({ name: e.target.value })}
                            />
                        </Field>
                        <Field label={t('combatCategory')} htmlFor="custom-weapon-category">
                            <select
                                id="custom-weapon-category"
                                value={custom.category}
                                onChange={e =>
                                    update({ category: e.target.value as WeaponCategory })
                                }
                            >
                                {WEAPON_CATEGORIES.map(category => (
                                    <option key={category} value={category}>
                                        {t(category)}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field label={t('combatDamageType')} htmlFor="custom-weapon-type">
                            <select
                                id="custom-weapon-type"
                                value={custom.damageType}
                                onChange={e => update({ damageType: e.target.value as DamageType })}
                            >
                                {DAMAGE_TYPES.map(type => (
                                    <option key={type} value={type}>
                                        {t(type)}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </FormGrid>
                    <div className="row l-distributed l-lastSmall">
                        <span>{t('damageRating')}</span>
                        <Stepper
                            label={t('damageRating')}
                            value={custom.damage}
                            min={0}
                            max={30}
                            onChange={damage => update({ damage })}
                        />
                    </div>
                    <div className="row l-distributed l-lastSmall">
                        <span>{t('fireRate')}</span>
                        <Stepper
                            label={t('fireRate')}
                            value={custom.fireRate}
                            min={0}
                            max={10}
                            onChange={fireRate => update({ fireRate })}
                        />
                    </div>
                    <span className="u-font-s">{t('combatEffectsHint')}</span>
                    <div className="combat-arsenal__effects">
                        {CUSTOM_WEAPON_EFFECTS.map(raw => {
                            const { effect } = parseEffect(raw);
                            const chosen = custom.effects.find(
                                e => parseEffect(e).effect === effect,
                            );
                            return (
                                <Tag
                                    key={effect}
                                    isEmpty={!chosen}
                                    tooltipId={`${effect}Description`}
                                    onClick={() => toggleEffect(chosen ?? raw)}
                                >
                                    {t(effect)}
                                    {chosen && parseEffect(chosen).rating > 0
                                        ? ` ${parseEffect(chosen).rating}`
                                        : ''}
                                </Tag>
                            );
                        })}
                    </div>
                    {custom.effects
                        .map(parseEffect)
                        .filter(e => e.rating > 0)
                        .map(({ effect, rating }) => (
                            <div key={effect} className="row l-distributed l-lastSmall">
                                <span>{t(effect)}</span>
                                <Stepper
                                    label={t(effect)}
                                    value={rating}
                                    min={1}
                                    max={9}
                                    onChange={next => setEffectRating(effect, next)}
                                />
                            </div>
                        ))}
                </>
            ) : (
                <AddItemFromListContent
                    itemType="weapon"
                    withQuantity={false}
                    includeUnacquirable
                    setIsFormValid={setIsPickValid}
                    setOnConfirmCallback={setOnPickConfirm}
                    setOnBuyCallback={noBuy}
                    onPick={pickWeapon}
                />
            )}
        </BasePopup>
    );
}

export default ArsenalWeaponPopup;
