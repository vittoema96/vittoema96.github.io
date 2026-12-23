import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { compiledData } from '@/data/index.ts';
import { useItemManagement } from '@/app/inventory/useItemManagement.ts';
import { useWeightUnit } from '@/app/settings/useWeightUnit.ts';
import { Field } from '@/shared/ui/Field.tsx';
import { convertWeight, parseDisplayedWeight } from '@/shared/utils/weight.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import {
    AID_CATEGORIES,
    APPAREL_CATEGORIES,
    APPAREL_LAYERS,
    ApparelCategory,
    ApparelLayer,
    BODY_PART_LIST,
    BodyPart,
    CUSTOM_DEFINITION_ID,
    DAMAGE_TYPES,
    DamageType,
    Item,
    ItemDefinition,
    WEAPON_CATEGORIES,
} from '@/features/item/types.ts';
import { ItemDefinitionSchema } from '@/features/item/schemas/definition.schemas.ts';
import { RANGES } from '@/features/item/schemas/weapon.schemas.ts';
import { isPlayerAcquirable, isType } from '@/features/item/utils.ts';
import { getApparelLayer, getCategoryLayer, mapItemLocations } from '@/features/item/apparel.ts';
import type { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import type { WeightUnit } from '@/services/UISettingsManager.ts';
import type { CharacterItem } from '@/features/character/model/types.ts';
import RarityOptions from '@/app/inventory/RarityOptions.tsx';
import './AddCustomDefinitionContent.css';

export type CustomDefinitionType = 'weapon' | 'apparel' | 'aid';

export const CUSTOM_DEFINITION_TYPES: readonly CustomDefinitionType[] = [
    'weapon',
    'apparel',
    'aid',
];

/** Apparel categories a player can pick: robot parts are installed by origin, not bought. */
const CUSTOM_APPAREL_CATEGORIES = APPAREL_CATEGORIES.filter(
    category => category !== 'robotPart' && category !== 'powerArmor',
);

/**
 * A quality or effect and its ranks: `effectPiercing:1` and `effectPiercing:2` are one option
 * with two ranks. An option without ranks is a plain id.
 */
interface OptionFamily {
    id: string;
    ranks: string[];
}

function optionFamilies(values: readonly string[]): OptionFamily[] {
    const ranksById = new Map<string, string[]>();
    for (const value of values) {
        const [id = value, ...rest] = value.split(':');
        const ranks = ranksById.get(id) ?? [];
        if (rest.length > 0) {
            ranks.push(rest.join(':'));
        }
        ranksById.set(id, ranks);
    }
    return [...ranksById]
        .map(([id, ranks]) => ({ id, ranks: [...new Set(ranks)].sort(compareRanks) }))
        .sort((left, right) => left.id.localeCompare(right.id));
}

function compareRanks(left: string, right: string): number {
    const leftNumber = Number(left);
    const rightNumber = Number(right);
    if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
        return leftNumber - rightNumber;
    }
    return left.localeCompare(right);
}

/** Qualities and effects offered for custom weapons: the ones the database already uses. */
const WEAPON_QUALITY_FAMILIES = optionFamilies(
    Object.values(compiledData.weapon)
        .flatMap(weapon => weapon.QUALITIES)
        .filter(
            quality =>
                !['qualityMrHandyOnly', 'qualityRobotOnly', 'qualitySelfDestruct'].includes(
                    quality,
                ) && !quality.startsWith('qualitySpecial'),
        ),
);
const WEAPON_EFFECT_FAMILIES = optionFamilies(
    Object.values(compiledData.weapon).flatMap(weapon => weapon.EFFECTS),
);

/** Ammo type of weapons that use none (melee), as in the database. */
const NO_AMMO = 'na';

interface DefinitionForm {
    name: string;
    copyFrom: string;
    category: string;
    quantity: string;
    weight: string;
    value: string;
    rarity: string;
    // weapon
    damageRating: string;
    damageTypes: DamageType[];
    fireRate: string;
    range: string;
    ammo: string;
    qualities: string[];
    effects: string[];
    // apparel
    physical: string;
    energy: string;
    radiation: string;
    locations: BodyPart[];
    layer: ApparelLayer;
    // aid
    duration: string;
    hpGain: string;
    radioactive: string;
    addictive: string;
}

const EMPTY_FORM: DefinitionForm = {
    name: '',
    copyFrom: '',
    category: '',
    quantity: '1',
    weight: '0',
    value: '0',
    rarity: '0',
    damageRating: '0',
    damageTypes: ['physical'],
    fireRate: '',
    range: 'rangeM',
    ammo: NO_AMMO,
    qualities: [],
    effects: [],
    physical: '0',
    energy: '0',
    radiation: '0',
    locations: ['torso'],
    layer: 'under',
    duration: 'durationInstant',
    hpGain: '',
    radioactive: '',
    addictive: '',
};

function defaultCategory(type: CustomDefinitionType): string {
    if (type === 'weapon') {
        return WEAPON_CATEGORIES[0];
    }
    if (type === 'apparel') {
        return CUSTOM_APPAREL_CATEGORIES[0] ?? '';
    }
    return AID_CATEGORIES[0];
}

function categoryOptions(type: CustomDefinitionType): readonly string[] {
    if (type === 'weapon') {
        return WEAPON_CATEGORIES;
    }
    if (type === 'apparel') {
        return CUSTOM_APPAREL_CATEGORIES;
    }
    return AID_CATEGORIES;
}

function numberOf(value: string): number {
    const parsed = Number.parseInt(value, 10);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function numberOrNull(value: string): number | null {
    return value.trim() === '' ? null : numberOf(value);
}

/**
 * Body parts of a stock piece. A single arm or leg piece (worn on the side chosen when equipping)
 * becomes a left one; the player can switch it.
 */
function toBodyParts(locations: ApparelItem['LOCATIONS_COVERED']): BodyPart[] {
    const parts = locations.flatMap(location => {
        if (location === 'arm') {
            return ['leftArm'];
        }
        if (location === 'leg') {
            return ['leftLeg'];
        }
        return mapItemLocations([location]);
    });
    return BODY_PART_LIST.filter(part => parts.includes(part));
}

function finiteOr(value: number | string, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The stored definition for the form, or null while the form is not valid. */
function buildDefinition(
    type: CustomDefinitionType,
    form: DefinitionForm,
    unit: WeightUnit,
): ItemDefinition | null {
    const common = {
        ID: CUSTOM_DEFINITION_ID,
        CATEGORY: form.category,
        TAGS: [],
        WEIGHT: Math.max(0, parseDisplayedWeight(Number.parseFloat(form.weight) || 0, unit)),
        COST: Math.max(0, numberOf(form.value)),
        RARITY: Math.min(6, Math.max(0, numberOf(form.rarity))),
    };
    let candidate: Record<string, unknown>;
    if (type === 'weapon') {
        candidate = {
            ...common,
            TYPE: 'weapon',
            DAMAGE_RATING: Math.max(0, numberOf(form.damageRating)),
            DAMAGE_TYPES: form.damageTypes,
            FIRE_RATE: form.fireRate.trim() === '' ? '-' : Math.max(0, numberOf(form.fireRate)),
            RANGE: form.range,
            AMMO_TYPE: form.ammo,
            EFFECTS: form.effects,
            QUALITIES: form.qualities,
            AVAILABLE_MODS: [],
        };
    } else if (type === 'apparel') {
        candidate = {
            ...common,
            TYPE: 'apparel',
            PHYSICAL_RES: Math.max(0, numberOf(form.physical)),
            ENERGY_RES: Math.max(0, numberOf(form.energy)),
            RADIATION_RES: Math.max(0, numberOf(form.radiation)),
            LOCATIONS_COVERED: form.locations,
            // Kept only when it differs from the category's layer
            ...(form.layer !== getCategoryLayer(form.category as ApparelCategory) && {
                LAYER: form.layer,
            }),
            EFFECTS: [],
            AVAILABLE_MODS: [],
        };
    } else {
        candidate = {
            ...common,
            TYPE: 'aid',
            DURATION: form.duration,
            HP_GAIN: numberOrNull(form.hpGain),
            RADIOACTIVE: numberOrNull(form.radioactive),
            ADDICTIVE: numberOrNull(form.addictive),
        };
    }
    const parsed = ItemDefinitionSchema.safeParse(candidate);
    return parsed.success ? parsed.data : null;
}

/** Form values of a stock or custom item of this type (its name is left to the caller). */
function formFromItemData(item: Item, unit: WeightUnit): Partial<DefinitionForm> {
    const weight = finiteOr(item.WEIGHT, 0);
    const common = {
        category: item.CATEGORY,
        weight: `${Number(convertWeight(weight, unit).toFixed(1))}`,
        value: `${finiteOr(item.COST, 0)}`,
        rarity: `${finiteOr(item.RARITY, 0)}`,
    };
    if (isType(item, 'weapon')) {
        return {
            ...common,
            damageRating: `${item.DAMAGE_RATING}`,
            damageTypes: [...item.DAMAGE_TYPES],
            fireRate: item.FIRE_RATE === '-' ? '' : `${item.FIRE_RATE}`,
            range: item.RANGE,
            ammo: item.AMMO_TYPE,
            qualities: [...item.QUALITIES],
            effects: [...item.EFFECTS],
        };
    }
    if (isType(item, 'apparel')) {
        return {
            ...common,
            physical: `${item.PHYSICAL_RES}`,
            energy: `${item.ENERGY_RES}`,
            radiation: `${item.RADIATION_RES}`,
            locations: toBodyParts(item.LOCATIONS_COVERED),
            layer: getApparelLayer(item),
        };
    }
    if (isType(item, 'aid')) {
        return {
            ...common,
            duration: item.DURATION,
            hpGain: item.HP_GAIN === null ? '' : `${item.HP_GAIN}`,
            radioactive: item.RADIOACTIVE === null ? '' : `${item.RADIOACTIVE}`,
            addictive: item.ADDICTIVE === null ? '' : `${item.ADDICTIVE}`,
        };
    }
    return {};
}

/** Form values copied from a database item of the same type, with its name. */
function formFromDatabaseItem(
    type: CustomDefinitionType,
    id: string,
    unit: WeightUnit,
    t: (key: string) => string,
): Partial<DefinitionForm> {
    const item = (compiledData[type] as Record<string, Item | undefined>)[id];
    if (!item) {
        return {};
    }
    return { ...formFromItemData(item, unit), name: t(id) };
}

/**
 * Creates a custom weapon, apparel or aid: a stack that carries its own definition instead of
 * a database ID. The stats can start from a database item of the same type.
 */
function AddCustomDefinitionContent({
    itemType,
    existing,
    setIsFormValid,
    setOnConfirmCallback,
}: Readonly<{
    itemType: CustomDefinitionType;
    /** The stack being edited; without it the form creates a new item */
    existing?: CharacterItem | undefined;
    setIsFormValid: (valid: boolean) => void;
    setOnConfirmCallback: (callback: () => void) => void;
}>) {
    const { t } = useTranslation();
    const { addItem, editCustomItem } = useItemManagement();
    const weightUnit = useWeightUnit();
    const [form, setForm] = useState<DefinitionForm>(() => {
        if (existing?.definition) {
            return {
                ...EMPTY_FORM,
                ...formFromItemData(existing.definition, weightUnit),
                name: existing.customName ?? '',
                quantity: `${existing.quantity}`,
            };
        }
        const category = defaultCategory(itemType);
        return {
            ...EMPTY_FORM,
            category,
            ...(itemType === 'apparel' && {
                layer: getCategoryLayer(category as ApparelCategory),
            }),
        };
    });

    const update = useCallback((patch: Partial<DefinitionForm>) => {
        setForm(prev => ({ ...prev, ...patch }));
    }, []);

    const copyOptions = useMemo(
        () =>
            sortByLocalizedLabel(
                Object.values(compiledData[itemType] as Record<string, Item>).filter(
                    item =>
                        isPlayerAcquirable(item) &&
                        // Robot parts and power armor cannot be custom apparel
                        (itemType !== 'apparel' ||
                            (CUSTOM_APPAREL_CATEGORIES as readonly string[]).includes(
                                item.CATEGORY,
                            )),
                ),
                t,
                item => item.ID,
            ),
        [itemType, t],
    );
    const ammoOptions = useMemo(() => sortByLocalizedLabel(Object.keys(compiledData.ammo), t), [t]);

    const definition = useMemo(
        () => buildDefinition(itemType, form, weightUnit),
        [itemType, form, weightUnit],
    );
    const quantity = Math.max(1, numberOf(form.quantity));
    const isValid = form.name.trim().length > 0 && definition !== null;

    useEffect(() => {
        setIsFormValid(isValid);
    }, [isValid, setIsFormValid]);

    const handleCopy = (id: string) => {
        if (!id) {
            update({ copyFrom: '' });
            return;
        }
        const values = formFromDatabaseItem(itemType, id, weightUnit, t);
        update({
            ...values,
            copyFrom: id,
            name: form.name.trim() ? form.name : (values.name ?? ''),
        });
    };

    const handleConfirm = useCallback(() => {
        const stored = buildDefinition(itemType, form, weightUnit);
        if (!stored) {
            return;
        }
        if (existing) {
            editCustomItem(existing, {
                customName: form.name.trim(),
                quantity,
                definition: stored,
            });
            return;
        }
        addItem({
            id: CUSTOM_DEFINITION_ID,
            customName: form.name.trim(),
            quantity,
            mods: [],
            definition: stored,
        });
    }, [addItem, editCustomItem, existing, form, itemType, quantity, weightUnit]);

    useEffect(() => {
        setOnConfirmCallback(() => handleConfirm);
    }, [handleConfirm, setOnConfirmCallback]);

    const categories = categoryOptions(itemType);

    return (
        <>
            <p className="custom-definition__hint">{t('customDefinitionHint')}</p>
            <div className="form-grid form-grid--2">
                {!existing && (
                    <div className="field--full">
                        <Field layout="stacked" label={t('copyFrom')} htmlFor="custom-def-copy">
                            <select
                                id="custom-def-copy"
                                value={form.copyFrom}
                                onChange={e => handleCopy(e.target.value)}
                            >
                                <option value="">{t('none')}</option>
                                {copyOptions.map(item => (
                                    <option key={item.ID} value={item.ID}>
                                        {t(item.ID)}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </div>
                )}
                <div className="field--full">
                    <Field layout="stacked" label={t('name')} htmlFor="custom-def-name">
                        <input
                            id="custom-def-name"
                            type="text"
                            value={form.name}
                            onChange={e => update({ name: e.target.value })}
                            maxLength={80}
                            autoFocus
                        />
                    </Field>
                </div>
                <div className="field--full">
                    <Field layout="stacked" label={t('type')} htmlFor="custom-def-category">
                        <select
                            id="custom-def-category"
                            value={form.category}
                            onChange={e =>
                                update({
                                    category: e.target.value,
                                    ...(itemType === 'apparel' && {
                                        layer: getCategoryLayer(e.target.value as ApparelCategory),
                                    }),
                                })
                            }
                        >
                            {categories.map(category => (
                                <option key={category} value={category}>
                                    {t(category)}
                                </option>
                            ))}
                        </select>
                    </Field>
                </div>
                <Field layout="stacked" label={t('quantity')} htmlFor="custom-def-quantity">
                    <input
                        id="custom-def-quantity"
                        type="number"
                        min="1"
                        step="1"
                        value={form.quantity}
                        onChange={e => update({ quantity: e.target.value })}
                    />
                </Field>
                <Field
                    layout="stacked"
                    label={`${t('weight')} (${weightUnit})`}
                    htmlFor="custom-def-weight"
                >
                    <input
                        id="custom-def-weight"
                        type="number"
                        min="0"
                        step="0.5"
                        value={form.weight}
                        onChange={e => update({ weight: e.target.value })}
                    />
                </Field>
                <Field layout="stacked" label={t('value')} htmlFor="custom-def-value">
                    <input
                        id="custom-def-value"
                        type="number"
                        min="0"
                        step="1"
                        value={form.value}
                        onChange={e => update({ value: e.target.value })}
                    />
                </Field>
                <Field layout="stacked" label={t('rarity')} htmlFor="custom-def-rarity">
                    <select
                        id="custom-def-rarity"
                        value={form.rarity}
                        onChange={e => update({ rarity: e.target.value })}
                    >
                        <RarityOptions />
                    </select>
                </Field>

                {itemType === 'weapon' && (
                    <>
                        <Field
                            layout="stacked"
                            label={t('damageRating')}
                            htmlFor="custom-def-damage"
                        >
                            <input
                                id="custom-def-damage"
                                type="number"
                                min="0"
                                step="1"
                                value={form.damageRating}
                                onChange={e => update({ damageRating: e.target.value })}
                            />
                        </Field>
                        <div className="field--full">
                            <Field layout="stacked" label={t('damageTypes')}>
                                <CheckboxGroup
                                    options={DAMAGE_TYPES}
                                    selected={form.damageTypes}
                                    onChange={damageTypes => update({ damageTypes })}
                                />
                            </Field>
                        </div>
                        <Field
                            layout="stacked"
                            label={t('fireRate')}
                            htmlFor="custom-def-fire-rate"
                        >
                            <input
                                id="custom-def-fire-rate"
                                type="number"
                                min="0"
                                step="1"
                                placeholder="-"
                                value={form.fireRate}
                                onChange={e => update({ fireRate: e.target.value })}
                            />
                        </Field>
                        <Field layout="stacked" label={t('range')} htmlFor="custom-def-range">
                            <select
                                id="custom-def-range"
                                value={form.range}
                                onChange={e => update({ range: e.target.value })}
                            >
                                {[...RANGES, '-'].map(range => (
                                    <option key={range} value={range}>
                                        {range === '-' ? t('none') : t(range)}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <div className="field--full">
                            <Field layout="stacked" label={t('ammoType')} htmlFor="custom-def-ammo">
                                <select
                                    id="custom-def-ammo"
                                    value={form.ammo}
                                    onChange={e => update({ ammo: e.target.value })}
                                >
                                    <option value={NO_AMMO}>{t('none')}</option>
                                    {ammoOptions.map(ammo => (
                                        <option key={ammo} value={ammo}>
                                            {t(ammo)}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        </div>
                        <div className="field--full custom-definition__section">
                            <Field layout="stacked" label={t('qualities')}>
                                <FamilyGroup
                                    families={WEAPON_QUALITY_FAMILIES}
                                    selected={form.qualities}
                                    onChange={qualities => update({ qualities })}
                                />
                            </Field>
                        </div>
                        <div className="field--full custom-definition__section">
                            <Field layout="stacked" label={t('effects')}>
                                <FamilyGroup
                                    families={WEAPON_EFFECT_FAMILIES}
                                    selected={form.effects}
                                    onChange={effects => update({ effects })}
                                />
                            </Field>
                        </div>
                    </>
                )}

                {itemType === 'apparel' && (
                    <>
                        <Field
                            layout="stacked"
                            label={t('physicalRes')}
                            htmlFor="custom-def-physical"
                        >
                            <input
                                id="custom-def-physical"
                                type="number"
                                min="0"
                                step="1"
                                value={form.physical}
                                onChange={e => update({ physical: e.target.value })}
                            />
                        </Field>
                        <Field layout="stacked" label={t('energyRes')} htmlFor="custom-def-energy">
                            <input
                                id="custom-def-energy"
                                type="number"
                                min="0"
                                step="1"
                                value={form.energy}
                                onChange={e => update({ energy: e.target.value })}
                            />
                        </Field>
                        <Field
                            layout="stacked"
                            label={t('radiationRes')}
                            htmlFor="custom-def-radiation"
                        >
                            <input
                                id="custom-def-radiation"
                                type="number"
                                min="0"
                                step="1"
                                value={form.radiation}
                                onChange={e => update({ radiation: e.target.value })}
                            />
                        </Field>
                        <Field
                            layout="stacked"
                            label={t('apparelLayer')}
                            htmlFor="custom-def-layer"
                        >
                            <select
                                id="custom-def-layer"
                                value={form.layer}
                                onChange={e => update({ layer: e.target.value as ApparelLayer })}
                            >
                                {APPAREL_LAYERS.map(layer => (
                                    <option key={layer} value={layer}>
                                        {t(`apparelLayer_${layer}`)}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <div className="field--full">
                            <Field layout="stacked" label={t('locations')}>
                                <CheckboxGroup
                                    options={BODY_PART_LIST}
                                    selected={form.locations}
                                    onChange={locations => update({ locations })}
                                />
                            </Field>
                        </div>
                    </>
                )}

                {itemType === 'aid' && (
                    <>
                        <Field
                            layout="stacked"
                            label={t('aidDuration')}
                            htmlFor="custom-def-duration"
                        >
                            <select
                                id="custom-def-duration"
                                value={form.duration}
                                onChange={e => update({ duration: e.target.value })}
                            >
                                {['durationInstant', 'durationShort', 'durationLasting'].map(
                                    duration => (
                                        <option key={duration} value={duration}>
                                            {t(duration)}
                                        </option>
                                    ),
                                )}
                            </select>
                        </Field>
                        <Field layout="stacked" label="HP" htmlFor="custom-def-hp">
                            <input
                                id="custom-def-hp"
                                type="number"
                                min="0"
                                step="1"
                                value={form.hpGain}
                                onChange={e => update({ hpGain: e.target.value })}
                            />
                        </Field>
                        <Field
                            layout="stacked"
                            label={t('addictive')}
                            htmlFor="custom-def-addictive"
                        >
                            <input
                                id="custom-def-addictive"
                                type="number"
                                min="0"
                                step="1"
                                value={form.addictive}
                                onChange={e => update({ addictive: e.target.value })}
                            />
                        </Field>
                        <Field
                            layout="stacked"
                            label={t('radioactive')}
                            htmlFor="custom-def-radioactive"
                        >
                            <input
                                id="custom-def-radioactive"
                                type="number"
                                min="0"
                                step="1"
                                value={form.radioactive}
                                onChange={e => update({ radioactive: e.target.value })}
                            />
                        </Field>
                    </>
                )}
            </div>
        </>
    );
}

function CheckboxGroup<T extends string>({
    options,
    selected,
    onChange,
}: Readonly<{
    options: readonly T[];
    selected: readonly T[];
    onChange: (selected: T[]) => void;
}>) {
    const { t } = useTranslation();
    const toggle = (option: T) => {
        onChange(
            selected.includes(option)
                ? selected.filter(value => value !== option)
                : [...selected, option],
        );
    };
    return (
        <div className="custom-definition__options">
            {options.map(option => (
                <label key={option} className="custom-definition__option">
                    <input
                        type="checkbox"
                        checked={selected.includes(option)}
                        onChange={() => toggle(option)}
                    />
                    {t(String(option))}
                </label>
            ))}
        </div>
    );
}

/**
 * Qualities and effects, in two columns. A plain option, or one with a single rank such as
 * `qualityDelay:X`, is a checkbox; a ranked one shows its ranks as buttons in a row, and tapping
 * the active rank again removes it.
 */
function FamilyGroup({
    families,
    selected,
    onChange,
}: Readonly<{
    families: readonly OptionFamily[];
    selected: readonly string[];
    onChange: (selected: string[]) => void;
}>) {
    const { t } = useTranslation();
    const belongsTo = (value: string, id: string) => value === id || value.startsWith(`${id}:`);
    // Replaces whatever the family has selected with `value` (null removes it)
    const setFamily = (id: string, value: string | null) => {
        const rest = selected.filter(entry => !belongsTo(entry, id));
        onChange(value ? [...rest, value] : rest);
    };
    const plain = families
        .filter(family => family.ranks.length <= 1)
        .map(({ id, ranks: [rank] }) => ({
            id,
            value: rank === undefined ? id : `${id}:${rank}`,
            label: rank === undefined ? t(id) : `${t(id)} (${rank})`,
        }));
    const ranked = families.filter(family => family.ranks.length > 1);
    return (
        <div className="custom-definition__families">
            <div className="custom-definition__options">
                {plain.map(option => (
                    <label key={option.id} className="custom-definition__option">
                        <input
                            type="checkbox"
                            checked={selected.includes(option.value)}
                            onChange={() =>
                                setFamily(
                                    option.id,
                                    selected.includes(option.value) ? null : option.value,
                                )
                            }
                        />
                        {option.label}
                    </label>
                ))}
            </div>
            <div className="custom-definition__options custom-definition__options--ranked">
                {ranked.map(family => {
                    const active = selected.find(entry => belongsTo(entry, family.id));
                    return (
                        <div key={family.id} className="custom-definition__option">
                            <span className="custom-definition__option-name">{t(family.id)}</span>
                            <div
                                className="custom-definition__ranks"
                                role="group"
                                aria-label={t(family.id)}
                            >
                                {family.ranks.map(rank => {
                                    const value = `${family.id}:${rank}`;
                                    const isActive = active === value;
                                    return (
                                        <button
                                            key={rank}
                                            type="button"
                                            aria-pressed={isActive}
                                            className="custom-definition__rank"
                                            onClick={() =>
                                                setFamily(family.id, isActive ? null : value)
                                            }
                                        >
                                            {rank}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default AddCustomDefinitionContent;
