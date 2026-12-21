import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { GenericPopupProps } from '@/shared/ui/types.ts';
import Button from '@/shared/ui/Button.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import SubTabs from '@/shared/ui/SubTabs.tsx';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { ITEM_TYPE_MAP, ItemCategory, ItemType } from '@/features/item/types.ts';
import ItemCard from '@/app/inventory/cards/ItemCard.tsx';
import { BaseItem } from '@/features/item/types.ts';
import { compiledData } from '@/data';
import { isType, isUnacquirable } from '@/features/item/utils.ts';
import { useItemManagement } from '@/app/inventory/useItemManagement.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import { useWeightUnit } from '@/app/settings/useWeightUnit.ts';
import { convertWeight, parseDisplayedWeight } from '@/shared/utils/weight.ts';
import { AddImplantContent } from '@/app/character/ImplantList.tsx';
import { AddAddictionContent } from '@/app/character/ActiveEffectsDisplay.tsx';
import AddCustomDefinitionContent, {
    CUSTOM_DEFINITION_TYPES,
    CustomDefinitionType,
} from '@/app/inventory/AddCustomDefinitionContent.tsx';
import RarityOptions from '@/app/inventory/RarityOptions.tsx';

export interface AddItemPopupProps extends GenericPopupProps {
    /**
     * implant: the implants (STAT tab, edit mode), installed for free or bought.
     * addiction: an addiction for the STAT tab active effects (nothing to buy).
     */
    itemType: ItemType | 'implant' | 'addiction';
}

type RarityOperator = '=' | '>=' | '<=';
/** How each operator is shown on its button */
const RARITY_OPERATOR_SYMBOLS: Record<RarityOperator, string> = { '=': '=', '>=': '≥', '<=': '≤' };

const BUY_MAX_QUANTITY = 999;

function isCustomDefinitionType(
    type: ItemType | 'implant' | 'addiction',
): type is CustomDefinitionType {
    return (CUSTOM_DEFINITION_TYPES as readonly string[]).includes(type);
}

function AddItemPopup({ onClose, itemType }: Readonly<AddItemPopupProps>) {
    const { t } = useTranslation();

    const [isFormValid, setIsFormValid] = useState(false);
    const [onConfirmCallback, setOnConfirmCallback] = useState<() => void>(() => {});
    const [onBuyCallback, setOnBuyCallback] = useState<(() => void) | null>(null);

    // Custom item mode
    const [isCustomMode, setIsCustomMode] = useState(false);
    // Other items are created as misc custom items; weapons, apparel and aid with their own stats
    const canCreateCustom = itemType === 'other' || isCustomDefinitionType(itemType);

    useEffect(() => {
        if (isCustomMode) {
            setOnBuyCallback(null);
        }
    }, [isCustomMode]);

    const footerChildren = (
        <>
            {!isCustomMode && itemType !== 'addiction' && (
                <Button
                    variant="primary"
                    grow
                    disabled={!onBuyCallback}
                    onClick={() => {
                        onClose();
                        onBuyCallback?.();
                    }}
                >
                    {t('buy')}
                </Button>
            )}
        </>
    );

    let content;
    if (itemType === 'addiction') {
        content = (
            <AddAddictionContent
                setIsFormValid={setIsFormValid}
                setOnConfirmCallback={setOnConfirmCallback}
            />
        );
    } else if (itemType === 'implant') {
        content = (
            <AddImplantContent
                setIsFormValid={setIsFormValid}
                setOnConfirmCallback={setOnConfirmCallback}
                setOnBuyCallback={setOnBuyCallback}
            />
        );
    } else if (isCustomMode && isCustomDefinitionType(itemType)) {
        content = (
            <AddCustomDefinitionContent
                itemType={itemType}
                setIsFormValid={setIsFormValid}
                setOnConfirmCallback={setOnConfirmCallback}
            />
        );
    } else if (isCustomMode) {
        content = (
            <AddCustomItemContent
                itemType={itemType}
                setIsFormValid={setIsFormValid}
                setOnConfirmCallback={setOnConfirmCallback}
            />
        );
    } else {
        content = (
            <AddItemFromListContent
                itemType={itemType}
                setIsFormValid={setIsFormValid}
                setOnConfirmCallback={setOnConfirmCallback}
                setOnBuyCallback={setOnBuyCallback}
            />
        );
    }

    let title = isCustomMode ? 'customItem' : 'chooseItem';
    if (itemType === 'implant') {
        title = 'chooseImplant';
    } else if (itemType === 'addiction') {
        title = 'addAddiction';
    }

    return (
        <BasePopup
            title={title}
            onConfirm={() => {
                onConfirmCallback();
                onClose();
            }}
            onClose={onClose}
            confirmDisabled={!isFormValid}
            footerChildren={footerChildren}
            size={itemType === 'implant' || itemType === 'addiction' ? 'default' : 'wide'}
        >
            {canCreateCustom && (
                <SubTabs
                    tabs={[
                        { id: 'list', label: t('backToList') },
                        { id: 'custom', label: t('customTab') },
                    ]}
                    active={isCustomMode ? 'custom' : 'list'}
                    onSelect={tab => setIsCustomMode(tab === 'custom')}
                />
            )}
            {content}
        </BasePopup>
    );
}

export default AddItemPopup;

/**
 * Pick a database item by type and rarity, see its card and set its mods. Without `onPick` the
 * confirm adds it to the character; the Overseer's arsenal passes `onPick` (one weapon, no
 * quantity, every weapon of the data).
 */
export function AddItemFromListContent({
    itemType,
    setIsFormValid,
    setOnConfirmCallback,
    setOnBuyCallback,
    onPick,
    withQuantity = true,
    includeUnacquirable = false,
}: Readonly<{
    itemType: ItemType;
    setIsFormValid: (valid: boolean) => void;
    setOnConfirmCallback: (callback: () => void) => void;
    setOnBuyCallback: (callback: (() => void) | null) => void;
    /** Receives the chosen item instead of adding it to the character. */
    onPick?: ((item: CharacterItem) => void) | undefined;
    withQuantity?: boolean;
    /** Lists unacquirable, Mr Handy and companion weapons too. */
    includeUnacquirable?: boolean;
}>) {
    const { t } = useTranslation();
    const { addItem } = useItemManagement();
    const { showTradeItemPopup, showModifyItemPopup } = usePopup();

    const [selectedItem, setSelectedItem] = useState<BaseItem>();
    // Mods and legendary effect chosen before adding or buying; a new item starts without
    const [mods, setMods] = useState<string[]>([]);
    useEffect(() => {
        setMods([]);
    }, [selectedItem]);
    const [quantity, setQuantity] = useInputNumberState(1);
    const [categoryFilter, setCategoryFilter] = useState<ItemCategory>();
    const [rarityFilter, setRarityFilter] = useState<number>();
    const [rarityOperator, setRarityOperator] = useState<RarityOperator>('=');

    const availableItems = useMemo(() => {
        const allItems = Object.values(compiledData[itemType]).filter(item => {
            // Remove unacquirable
            if (!includeUnacquirable && isUnacquirable(item.ID)) {
                return false;
            }
            // If rarity or category filters, filter out what doesn't adhere
            if (categoryFilter && item.CATEGORY !== categoryFilter) {
                return false;
            }
            if (rarityFilter !== undefined) {
                const itemRarity = Number(item.RARITY);
                if (Number.isNaN(itemRarity)) {
                    return false;
                }
                if (rarityOperator === '=' && itemRarity !== rarityFilter) {
                    return false;
                }
                if (rarityOperator === '>=' && itemRarity < rarityFilter) {
                    return false;
                }
                if (rarityOperator === '<=' && itemRarity > rarityFilter) {
                    return false;
                }
            }

            // Filter out mrHandyOnly and companionWeapons
            const isWeapon = isType(item, 'weapon');
            return !(
                !includeUnacquirable &&
                isWeapon &&
                (item.QUALITIES.includes('qualityMrHandyOnly') || item.TAGS.includes('companion'))
            );
        });

        return sortByLocalizedLabel(allItems, t, item => item.ID);
    }, [itemType, categoryFilter, rarityFilter, rarityOperator, includeUnacquirable, t]);

    useEffect(() => {
        setSelectedItem(availableItems[0]);
    }, [availableItems]);

    useEffect(() => {
        setCategoryFilter(undefined);
        setRarityFilter(undefined);
        setRarityOperator('=');
    }, [itemType]);

    const toggleRarityOperator = useCallback(() => {
        setRarityOperator(current => {
            if (current === '=') {
                return '>=';
            }
            if (current === '>=') {
                return '<=';
            }
            return '=';
        });
    }, []);

    useEffect(() => {
        setIsFormValid(Boolean(selectedItem && quantity));
    }, [quantity, selectedItem, setIsFormValid]);

    useEffect(() => {
        if (!selectedItem || quantity === '') {
            setOnBuyCallback(null);
            return;
        }

        setOnBuyCallback(() => () => {
            showTradeItemPopup({
                characterItem: {
                    id: selectedItem.ID,
                    quantity,
                    equipped: false,
                    mods,
                },
                tradeMode: 'buy',
                initialQuantity: quantity,
                maxQuantity: BUY_MAX_QUANTITY,
            });
        });
    }, [quantity, selectedItem, mods, setOnBuyCallback, showTradeItemPopup]);

    const handleConfirm = useCallback(() => {
        if (selectedItem && quantity) {
            (onPick ?? addItem)({
                id: selectedItem.ID,
                quantity: quantity,
                equipped: false,
                mods,
            });
        }
    }, [selectedItem, quantity, mods, addItem, onPick]);

    // Registra la callback quando cambia
    useEffect(() => {
        setOnConfirmCallback(() => handleConfirm);
    }, [handleConfirm, setOnConfirmCallback]);

    const getCategories = () => {
        const categories = ITEM_TYPE_MAP[itemType].filter((c: any) => c !== 'companionWeapon');

        return sortByLocalizedLabel(categories, t, category => category || 'all').map(
            categoryFilter => {
                return (
                    <option key={categoryFilter} value={categoryFilter}>
                        {t(categoryFilter || 'all')}
                    </option>
                );
            },
        );
    };

    const previewCharacterItem = useMemo<CharacterItem | undefined>(() => {
        if (!selectedItem || quantity === '') {
            return undefined;
        }

        return {
            id: selectedItem.ID,
            quantity,
            equipped: false,
            mods,
        };
    }, [quantity, selectedItem, mods]);

    // Weapons and apparel can get mods and a legendary effect before they are added
    const isModdable = isType(selectedItem, 'weapon') || isType(selectedItem, 'apparel');

    return (
        <>
            <FormGrid>
                <Field label={t('type')} htmlFor="add-item-type">
                    <select
                        id="add-item-type"
                        value={categoryFilter ?? 'all'}
                        onChange={e => {
                            const value = e.target.value;
                            const filter = value === 'all' ? undefined : (value as ItemCategory);
                            setCategoryFilter(filter);
                        }}
                    >
                        <option value={'all'}>{t('all')}</option>
                        {getCategories()}
                    </select>
                </Field>

                <Field label={t('rarity')} htmlFor="add-item-rarity">
                    <Button
                        square
                        onClick={toggleRarityOperator}
                        aria-label={`${t('rarity')} ${RARITY_OPERATOR_SYMBOLS[rarityOperator]}`}
                    >
                        {RARITY_OPERATOR_SYMBOLS[rarityOperator]}
                    </Button>
                    <select
                        id="add-item-rarity"
                        value={rarityFilter ?? 'all'}
                        onChange={e => {
                            const value = e.target.value;
                            const filter = value === 'all' ? undefined : Number.parseInt(value);
                            setRarityFilter(filter);
                        }}
                    >
                        <option value={'all'}>{t('all')}</option>
                        <RarityOptions />
                    </select>
                </Field>

                <Field label={t('item')} htmlFor="add-item-pick">
                    <select
                        id="add-item-pick"
                        value={selectedItem?.ID ?? ''}
                        onChange={e => {
                            const item = availableItems.find(i => i.ID === e.target.value);
                            setSelectedItem(item);
                        }}
                    >
                        {availableItems.map(item => {
                            return (
                                <option key={item.ID} value={item.ID}>
                                    {t(item.ID)}
                                </option>
                            );
                        })}
                    </select>
                </Field>

                {withQuantity && (
                    <Field label={t('quantity')} htmlFor="add-item-quantity">
                        <input
                            id="add-item-quantity"
                            type="number"
                            min={1}
                            value={quantity}
                            onChange={e => {
                                setQuantity(e.target.value);
                            }}
                        />
                    </Field>
                )}
            </FormGrid>

            {previewCharacterItem && (
                <ItemCard
                    characterItem={previewCharacterItem}
                    showActions={false}
                    onModify={
                        isModdable
                            ? () =>
                                  showModifyItemPopup({
                                      characterItem: previewCharacterItem,
                                      onApply: setMods,
                                  })
                            : undefined
                    }
                />
            )}
        </>
    );
}

function AddCustomItemContent({
    itemType,
    existing,
    setIsFormValid,
    setOnConfirmCallback,
}: Readonly<{
    itemType: ItemType;
    /** The custom item being edited; without it the form creates a new one */
    existing?: CustomItem | undefined;
    setIsFormValid: (valid: boolean) => void;
    setOnConfirmCallback: (callback: () => void) => void;
}>) {
    const { t } = useTranslation();
    const { addItem, editCustomItem } = useItemManagement();
    const weightUnit = useWeightUnit();

    // Custom item mode
    const [customName, setCustomName] = useState(existing?.customName ?? '');
    const [customQuantity, setCustomQuantity] = useInputNumberState(existing?.quantity ?? 1);
    const [customWeight, setCustomWeight] = useState(
        existing ? `${Number(convertWeight(existing.WEIGHT, weightUnit).toFixed(1))}` : '0',
    );
    const [customValue, setCustomValue] = useInputNumberState(existing?.COST ?? 0);
    const [customRarity, setCustomRarity] = useInputNumberState(existing?.RARITY ?? 0);
    const [customDescription, setCustomDescription] = useState(existing?.description ?? '');

    useEffect(() => {
        setIsFormValid(customName.trim().length > 0);
    }, [customName, setIsFormValid]);

    const handleConfirm = useCallback(() => {
        // Custom items are kept apart from database items
        const item: Omit<CustomItem, 'uid'> = {
            customName: customName.trim(),
            quantity: Math.max(1, customQuantity || 1),

            COST: Math.max(0, customValue || 0),
            WEIGHT: Math.max(
                0,
                parseDisplayedWeight(Number.parseFloat(customWeight) || 0, weightUnit),
            ),
            RARITY: Math.min(6, Math.max(0, customRarity || 0)),
            TYPE: itemType,
            CATEGORY: 'custom',

            description: customDescription.trim() || undefined,
        };
        if (existing) {
            editCustomItem(existing, item);
        } else {
            addItem(item);
        }
    }, [
        addItem,
        editCustomItem,
        existing,
        customDescription,
        customName,
        customQuantity,
        customRarity,
        customValue,
        customWeight,
        itemType,
        weightUnit,
    ]);

    // Registra la callback quando cambia
    useEffect(() => {
        setOnConfirmCallback(() => handleConfirm);
    }, [handleConfirm, setOnConfirmCallback]);

    return (
        <>
            <FormGrid columns={2}>
                <Field label={t('name')} htmlFor="custom-item-name" layout="stacked" fullWidth>
                    <input
                        id="custom-item-name"
                        type="text"
                        value={customName}
                        onChange={e => setCustomName(e.target.value)}
                        maxLength={50}
                    />
                </Field>
                <Field label={t('quantity')} htmlFor="custom-item-quantity" layout="stacked">
                    <input
                        id="custom-item-quantity"
                        type="number"
                        min="1"
                        step="1"
                        value={customQuantity}
                        onChange={e => setCustomQuantity(e.target.value)}
                        onBlur={e => {
                            if (Number.isNaN(Number.parseInt(e.target.value))) {
                                setCustomQuantity(0);
                            }
                        }}
                    />
                </Field>
                <Field
                    label={`${t('weight')} (${weightUnit})`}
                    htmlFor="custom-item-weight"
                    layout="stacked"
                >
                    <input
                        id="custom-item-weight"
                        type="number"
                        min={0}
                        step={weightUnit === 'lb' ? 1 : 0.5}
                        value={customWeight}
                        onChange={e => {
                            const value = Number.parseFloat(e.target.value);
                            if (!Number.isNaN(value)) {
                                const step = weightUnit === 'lb' ? 1 : 0.5;
                                setCustomWeight(`${Math.round(value / step) * step}`);
                            }
                        }}
                        onBlur={e => {
                            if (Number.isNaN(Number.parseFloat(e.target.value))) {
                                setCustomWeight('0');
                            }
                        }}
                    />
                </Field>
                <Field label={t('value')} htmlFor="custom-item-value" layout="stacked">
                    <input
                        id="custom-item-value"
                        type="number"
                        min={0}
                        step={1}
                        value={customValue}
                        onChange={e => setCustomValue(e.target.value)}
                        onBlur={e => {
                            if (Number.isNaN(Number.parseInt(e.target.value))) {
                                setCustomValue(0);
                            }
                        }}
                    />
                </Field>
                <Field label={t('rarity')} htmlFor="custom-item-rarity" layout="stacked">
                    <select
                        id="custom-item-rarity"
                        value={customRarity}
                        onChange={e => setCustomRarity(e.target.value)}
                    >
                        <RarityOptions />
                    </select>
                </Field>
                <Field
                    label={t('description')}
                    htmlFor="custom-item-description"
                    layout="stacked"
                    fullWidth
                >
                    <textarea
                        id="custom-item-description"
                        value={customDescription}
                        onChange={e => setCustomDescription(e.target.value)}
                        placeholder={t('descriptionOptional')}
                        className="form-textarea"
                        maxLength={500}
                    />
                </Field>
            </FormGrid>
        </>
    );
}

export interface EditCustomItemPopupProps extends GenericPopupProps {
    /** A custom item, or a custom weapon, apparel or aid */
    characterItem: CharacterItem | CustomItem;
}

/** Edits a custom item, or a custom weapon, apparel or aid, with the form that creates it. */
export function EditCustomItemPopup({
    onClose,
    characterItem,
}: Readonly<EditCustomItemPopupProps>) {
    const [isFormValid, setIsFormValid] = useState(false);
    const [onConfirmCallback, setOnConfirmCallback] = useState<() => void>(() => {});

    let content = null;
    if (!('id' in characterItem)) {
        content = (
            <AddCustomItemContent
                itemType={characterItem.TYPE}
                existing={characterItem}
                setIsFormValid={setIsFormValid}
                setOnConfirmCallback={setOnConfirmCallback}
            />
        );
    } else if (characterItem.definition && isCustomDefinitionType(characterItem.definition.TYPE)) {
        content = (
            <AddCustomDefinitionContent
                itemType={characterItem.definition.TYPE}
                existing={characterItem}
                setIsFormValid={setIsFormValid}
                setOnConfirmCallback={setOnConfirmCallback}
            />
        );
    }

    return (
        <BasePopup
            title="modify"
            onConfirm={() => {
                onConfirmCallback();
                onClose();
            }}
            onClose={onClose}
            confirmDisabled={!isFormValid}
            size="wide"
        >
            {content}
        </BasePopup>
    );
}
