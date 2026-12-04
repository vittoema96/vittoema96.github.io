import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { CharacterItem } from '@/features/character/model/types.ts';
import { GenericPopupProps } from '@/shared/ui/types.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { ITEM_TYPE_MAP, ItemCategory, ItemType } from '@/features/item/types.ts';
import ItemBaseCard from '@/app/inventory/cards/BaseCard.tsx';
import WeaponContent from '@/app/inventory/cards/weapon/WeaponContent.tsx';
import ApparelContent from '@/app/inventory/cards/apparel/ApparelContent.tsx';
import AidContent from '@/app/inventory/cards/aid/AidContent.tsx';
import OtherContent from '@/app/inventory/cards/ammo/OtherContent.tsx';
import { BaseItem } from '@/features/item/types.ts';
import { compiledData } from '@/data';
import { isType, isUnacquirable } from '@/features/item/utils.ts';
import { useItemManagement } from '@/app/inventory/useItemManagement.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import { useWeightUnit } from '@/app/settings/useWeightUnit.ts';
import { parseDisplayedWeight } from '@/shared/utils/weight.ts';

export interface AddItemPopupProps extends GenericPopupProps {
    itemType: ItemType;
}

type RarityOperator = '=' | '>=' | '<=';

const BUY_MAX_QUANTITY = 999;

function AddItemPopup({ onClose, itemType }: Readonly<AddItemPopupProps>) {
    const { t } = useTranslation();

    const [isFormValid, setIsFormValid] = useState(false);
    const [onConfirmCallback, setOnConfirmCallback] = useState<() => void>(() => {});
    const [onBuyCallback, setOnBuyCallback] = useState<(() => void) | null>(null);

    // Custom item mode
    const [isCustomMode, setIsCustomMode] = useState(false);

    useEffect(() => {
        if (isCustomMode) {
            setOnBuyCallback(null);
        }
    }, [isCustomMode]);

    const footerChildren = (
        <>
            {!isCustomMode && (
                <button
                    type="button"
                    className="confirmButton"
                    disabled={!onBuyCallback}
                    onClick={() => {
                        onClose();
                        onBuyCallback?.();
                    }}
                >
                    {t('buy')}
                </button>
            )}

            {itemType === 'other' && (
                <button
                    type="button"
                    className="closeButton"
                    onClick={() => setIsCustomMode(!isCustomMode)}
                >
                    {t(isCustomMode ? 'backToList' : 'customItem')}
                </button>
            )}
        </>
    );

    return (
        <BasePopup
            title={isCustomMode ? 'customItem' : 'chooseItem'}
            onConfirm={() => {
                onConfirmCallback();
                onClose();
            }}
            onClose={onClose}
            confirmDisabled={!isFormValid}
            footerChildren={footerChildren}
        >
            <hr />

            {isCustomMode ? (
                <AddCustomItemContent
                    itemType={itemType}
                    setIsFormValid={setIsFormValid}
                    setOnConfirmCallback={setOnConfirmCallback}
                />
            ) : (
                <AddItemFromListContent
                    itemType={itemType}
                    setIsFormValid={setIsFormValid}
                    setOnConfirmCallback={setOnConfirmCallback}
                    setOnBuyCallback={setOnBuyCallback}
                />
            )}
        </BasePopup>
    );
}

export default AddItemPopup;

function AddItemFromListContent({
    itemType,
    setIsFormValid,
    setOnConfirmCallback,
    setOnBuyCallback,
}: Readonly<{
    itemType: ItemType;
    setIsFormValid: (valid: boolean) => void;
    setOnConfirmCallback: (callback: () => void) => void;
    setOnBuyCallback: (callback: (() => void) | null) => void;
}>) {
    const { t } = useTranslation();
    const { addItem } = useItemManagement();
    const { showTradeItemPopup } = usePopup();

    const [selectedItem, setSelectedItem] = useState<BaseItem>();
    const [quantity, setQuantity] = useInputNumberState(1);
    const [categoryFilter, setCategoryFilter] = useState<ItemCategory>();
    const [rarityFilter, setRarityFilter] = useState<number>();
    const [rarityOperator, setRarityOperator] = useState<RarityOperator>('=');

    const availableItems = useMemo(() => {
        const allItems = Object.values(compiledData[itemType]).filter(item => {
            // Remove unacquirable
            if (isUnacquirable(item.ID)) {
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
                isWeapon &&
                (item.QUALITIES.includes('qualityMrHandyOnly') || item.TAGS.includes('companion'))
            );
        });

        return sortByLocalizedLabel(allItems, t, item => item.ID);
    }, [itemType, categoryFilter, rarityFilter, rarityOperator, t]);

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
                    mods: [],
                },
                tradeMode: 'buy',
                initialQuantity: quantity,
                maxQuantity: BUY_MAX_QUANTITY,
            });
        });
    }, [quantity, selectedItem, setOnBuyCallback, showTradeItemPopup]);

    const handleConfirm = useCallback(() => {
        if (selectedItem && quantity) {
            addItem({
                id: selectedItem.ID,
                quantity: quantity,
                equipped: false,
                mods: [],
            });
        }
    }, [selectedItem, quantity, addItem]);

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
            mods: [],
        };
    }, [quantity, selectedItem]);

    const previewContentRenderer = useMemo(() => {
        if (!selectedItem) {
            return null;
        }

        if (isType(selectedItem, 'weapon')) {
            return WeaponContent;
        }
        if (isType(selectedItem, 'apparel')) {
            return ApparelContent;
        }
        if (isType(selectedItem, 'aid')) {
            return AidContent;
        }
        return OtherContent;
    }, [selectedItem]);

    return (
        <>
            {/* Category Filter */}
            <div className="row form-section">
                <label className="form-label">{t('type')}:</label>
                <select
                    value={categoryFilter ?? 'all'}
                    onChange={e => {
                        const value = e.target.value;
                        const filter = value === 'all' ? undefined : (value as ItemCategory);
                        setCategoryFilter(filter);
                    }}
                    aria-label="Type filter"
                    className="u-flex-grow"
                >
                    <option value={'all'}>{t('all')}</option>
                    {getCategories()}
                </select>
            </div>

            {/* Rarity Filter */}
            <div className="row form-section">
                <label className="form-label">{t('rarity')}</label>
                <button
                    type="button"
                    onClick={toggleRarityOperator}
                    aria-label="Rarity comparison operator"
                    className="form-control--compact"
                >
                    {rarityOperator}
                </button>
                <select
                    value={rarityFilter ?? 'all'}
                    onChange={e => {
                        const value = e.target.value;
                        const filter = value === 'all' ? undefined : Number.parseInt(value);
                        setRarityFilter(filter);
                    }}
                    aria-label="Rarity filter"
                    className="u-flex-grow"
                >
                    <option value={'all'}>{t('all')}</option>
                    <option value={0}>{t('rarity0')}</option>
                    <option value={1}>{t('rarity1')}</option>
                    <option value={2}>{t('rarity2')}</option>
                    <option value={3}>{t('rarity3')}</option>
                    <option value={4}>{t('rarity4')}</option>
                    <option value={5}>{t('rarity5')}</option>
                    <option value={6}>{t('rarity6')}</option>
                </select>
            </div>

            <div className="row">
                <select
                    onChange={e => {
                        const item = availableItems.find(i => i.ID === e.target.value);
                        setSelectedItem(item);
                    }}
                    aria-label="Object picker"
                    className="u-flex-grow"
                >
                    {availableItems.map(item => {
                        return (
                            <option key={item.ID} value={item.ID}>
                                {t(item.ID)}
                            </option>
                        );
                    })}
                </select>

                <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={e => {
                        setQuantity(e.target.value);
                    }}
                    aria-label="Object quantity"
                    className="form-control--quantity"
                />
            </div>

            {previewCharacterItem && previewContentRenderer && (
                <div className="preview-card__container">
                    <ItemBaseCard
                        characterItem={previewCharacterItem}
                        action={undefined}
                        contentRenderer={previewContentRenderer}
                        className="preview-card"
                    />
                </div>
            )}
        </>
    );
}

function AddCustomItemContent({
    itemType,
    setIsFormValid,
    setOnConfirmCallback,
}: Readonly<{
    itemType: ItemType;
    setIsFormValid: (valid: boolean) => void;
    setOnConfirmCallback: (callback: () => void) => void;
}>) {
    const { t } = useTranslation();
    const { addItem } = useItemManagement();
    const weightUnit = useWeightUnit();

    // Custom item mode
    const [customName, setCustomName] = useState('');
    const [customQuantity, setCustomQuantity] = useInputNumberState(1);
    const [customWeight, setCustomWeight] = useState('0');
    const [customValue, setCustomValue] = useInputNumberState(0);
    const [customRarity, setCustomRarity] = useInputNumberState(0);
    const [customDescription, setCustomDescription] = useState('');

    useEffect(() => {
        setIsFormValid(customName.trim().length > 0);
    }, [customName, setIsFormValid]);

    const handleConfirm = useCallback(() => {
        // Create custom item (separate from database items)
        addItem({
            customName: customName.trim(),
            quantity: Math.max(1, customQuantity || 1),

            COST: Math.max(0, customValue || 0),
            WEIGHT: Math.max(
                0,
                parseDisplayedWeight(Number.parseFloat(customWeight) || 0, weightUnit),
            ),
            RARITY: Math.max(0, customRarity || 0),
            TYPE: itemType,
            CATEGORY: 'custom',

            description: customDescription.trim() || undefined,
        });
    }, [
        addItem,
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
            {/* Weight, Value, Rarity - Single Row */}
            <div className="row form-controls-summary">
                <div className="form-control-group">
                    <i className="fas fa-weight-hanging" title={t('weight')}></i>
                    <input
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
                        className="form-control--compact"
                    />
                </div>
                <div className="form-control-group">
                    <i className="fas fa-coins" title={t('value')}></i>
                    <input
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
                        className="form-control--compact"
                    />
                </div>
                <div className="form-control-group">
                    <i className="fas fa-star" title={t('rarity')}></i>
                    <input
                        type="number"
                        min="0"
                        step="1"
                        max="6"
                        value={customRarity}
                        onChange={e => setCustomRarity(e.target.value)}
                        onBlur={e => {
                            if (Number.isNaN(Number.parseInt(e.target.value))) {
                                setCustomRarity(0);
                            }
                        }}
                        className="form-control--compact"
                    />
                </div>
            </div>

            {/* Name and Quantity - Single Row */}
            <div className="row">
                <input
                    type="text"
                    value={customName}
                    onChange={e => setCustomName(e.target.value)}
                    placeholder={t('name')}
                    className="u-flex-grow"
                    maxLength={50}
                />
                <div className="form-control-group">
                    <span title={t('quantity')}>x</span>
                    <input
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
                        className="form-control--compact"
                    />
                </div>
            </div>
            {/* Description */}
            <div className="form-section form-section--description">
                <label className="form-label form-label--block">{t('description')}:</label>
                <textarea
                    value={customDescription}
                    onChange={e => setCustomDescription(e.target.value)}
                    placeholder={t('descriptionOptional')}
                    className="form-textarea"
                    maxLength={500}
                />
            </div>
        </>
    );
}
