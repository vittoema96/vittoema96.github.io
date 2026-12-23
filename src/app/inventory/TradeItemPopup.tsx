import { getCharacterItemData } from '@/features/character/calculations/equipment.ts';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import Skill from '@/app/character/Skill.tsx';
import { ChangeEventHandler, useMemo, useState } from 'react';

import { useItemManagement } from '@/app/inventory/useItemManagement.ts';
import { getCurrencyUpdate, getTradeTotal } from '@/features/character/save/currency.ts';
import { getImplantDefinition } from '@/features/character/implants.ts';
import type { ImplantId } from '@/features/character/model/implants.ts';
import './TradeItemPopup.css';
import { getDisplayName } from '@/features/item/display.ts';

type TradeMode = 'sell' | 'buy';

/** Share of the list price a trader pays, before bartering. */
const SELL_RATE = 0.25;

export type TradeItemPopupProps = {
    onClose: () => void;
    tradeMode?: TradeMode;
    initialQuantity?: number;
    maxQuantity?: number;
} & (
    | { characterItem: CharacterItem | CustomItem; implant?: undefined }
    /** Buying an implant: one, at its list price */
    | { implant: ImplantId; characterItem?: undefined }
);

function TradeItemPopup({
    onClose,
    characterItem,
    implant,
    tradeMode = 'sell',
    initialQuantity,
    maxQuantity,
}: Readonly<TradeItemPopupProps>) {
    const { t } = useTranslation();
    const { showAlert } = usePopup();
    const { character, updateCharacter } = useCharacter();
    const { addItem, removeItem } = useItemManagement();
    const isBuying = implant !== undefined || tradeMode === 'buy';

    let itemData: { ID?: string | undefined; COST: number | string };
    if (implant) {
        itemData = { ID: implant, COST: getImplantDefinition(implant).cost };
    } else if ('id' in characterItem) {
        itemData = getCharacterItemData(characterItem, character)!;
    } else {
        itemData = characterItem;
    }

    const ownedQuantity = characterItem?.quantity ?? 1;
    const maxTradeQuantity = implant ? 1 : isBuying ? (maxQuantity ?? 999) : ownedQuantity;
    const startingQuantity = implant ? 1 : isBuying ? (initialQuantity ?? 1) : ownedQuantity;

    const [quantity, setQuantity] = useInputNumberState(startingQuantity);
    const basePrice = useMemo(() => Number(itemData.COST) || 0, [itemData.COST]);
    // Full price to buy, a quarter of it to sell (Corebook); bartering then moves the rate
    const [rate, setRate] = useState(isBuying ? 1 : SELL_RATE);
    const getUnitPrice = (atRate: number) => Math.round(basePrice * atRate * 100) / 100;
    // Unit price shown in the input, to the cent. The total uses the rate on the whole stack.
    const [price, setPrice] = useState<number | ''>(getUnitPrice(rate));
    // An item with no list price has no rate: the typed unit price is used as is.
    const getTotal = (count: number, unitPrice: number) =>
        basePrice > 0 ? getTradeTotal(count, basePrice, rate) : getTradeTotal(count, unitPrice, 1);

    const handleConfirm = () => {
        if (quantity && price !== '') {
            const total = getTotal(quantity, price);

            if (isBuying) {
                if (character.caps < total) {
                    showAlert(t('notEnoughCaps'));
                    return;
                }

                if (implant) {
                    updateCharacter(prev =>
                        prev.implants.includes(implant)
                            ? {}
                            : {
                                  ...getCurrencyUpdate(prev, { caps: total }, -1),
                                  implants: [...prev.implants, implant],
                              },
                    );
                    showAlert(t('boughtForCaps', { caps: total }));
                    return;
                }

                if (!characterItem || !('id' in characterItem)) {
                    return;
                }

                addItem(
                    {
                        id: characterItem.id,
                        quantity,
                        equipped: false,
                        // Mods and legendary effect chosen before buying (add popup)
                        mods: characterItem.mods,
                    },
                    { caps: total },
                );
                showAlert(t('boughtForCaps', { caps: total }));
                return;
            }

            if (!characterItem) {
                return;
            }
            showAlert(
                removeItem(characterItem, quantity, { caps: total })
                    ? t('soldForCaps', { caps: total })
                    : t('itemNoLongerAvailable'),
            );
        }
    };

    const handleAdjust = (delta: number) => {
        const currentPct = Math.round(rate * 100);
        let newPct = currentPct + delta * 100;
        if (newPct < 0) {
            newPct = 0;
        }
        const newRate = newPct / 100;

        setRate(newRate);
        setPrice(getUnitPrice(newRate));
    };

    const handleQuantityChange: ChangeEventHandler<HTMLInputElement> = e => {
        const value = e.target.value;

        // Allow empty string
        const val = Number.parseInt(value);
        if (Number.isNaN(val)) {
            setQuantity('');
        } else if (val >= 1 && val <= maxTradeQuantity) {
            setQuantity(val);
        }
    };

    const handlePriceChange: ChangeEventHandler<HTMLInputElement> = e => {
        const value = e.target.value;

        // Allow empty string
        const val = Number.parseFloat(value);
        if (Number.isNaN(val) || value === '') {
            setPrice('');
            setRate(0);
        } else if (val >= 0) {
            setPrice(val);
            if (basePrice > 0) {
                setRate(val / basePrice);
            }
        }
    };

    // Check if inputs are valid
    const isQuantityValid = quantity !== '' && quantity >= 1 && quantity <= maxTradeQuantity;
    const isPriceValid = price !== '' && price >= 0;
    const total = isQuantityValid && isPriceValid ? getTotal(quantity, price) : 0;
    const canAfford = !isBuying || character.caps >= total;
    const isFormValid = isQuantityValid && isPriceValid && canAfford;

    const itemName = characterItem ? getDisplayName(characterItem, t) : t(implant);

    return (
        <BasePopup
            title="barter"
            confirmLabel={isBuying ? 'buy' : 'confirm'}
            onConfirm={handleConfirm}
            onClose={onClose}
            confirmDisabled={!isFormValid}
        >
            <p className="no-margin">
                {itemName}
                <br />
                <span className="h5">{t(isBuying ? 'buying' : 'selling')}</span>
            </p>

            <FormGrid>
                {/* An implant is bought one at a time */}
                {!implant && (
                    <Field label={t('quantity')} htmlFor="trade-quantity">
                        <input
                            id="trade-quantity"
                            type="number"
                            min="1"
                            max={maxTradeQuantity}
                            value={quantity}
                            onChange={handleQuantityChange}
                            placeholder="1"
                        />
                    </Field>
                )}
                <Field label={`${t('price')} (${Math.round(rate * 100)}%)`} htmlFor="trade-price">
                    <Button size="s" onClick={() => handleAdjust(-0.1)}>
                        -10%
                    </Button>
                    <input
                        id="trade-price"
                        type="number"
                        min="0"
                        step="0.01"
                        value={price}
                        onChange={handlePriceChange}
                        placeholder="0"
                    />
                    <Button size="s" onClick={() => handleAdjust(0.1)}>
                        +10%
                    </Button>
                </Field>
            </FormGrid>

            <Skill skillId="barter" isEditing={false} />

            <hr />

            <div className="row l-spaceBetween">
                <span className="h2">{t('total')}</span>
                <span className={`h2 trade-popup__total${canAfford ? '' : ' text-failure'}`}>
                    {isBuying ? '-' : '+'}
                    {total}
                    <span className="themed-svg icon-m" data-icon="caps" />
                </span>
            </div>
        </BasePopup>
    );
}

export default TradeItemPopup;
