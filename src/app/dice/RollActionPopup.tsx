import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import { ApCostRow, useGroupAp } from '@/app/party/groupAp.tsx';
import type { FeatRollAction } from '@/features/character/feats/types.ts';

export interface RollActionPopupProps {
    title: string;
    content: string;
    cost: NonNullable<FeatRollAction['cost']>;
    /** AP of one use from a value the player picks (such as the target's Defense). */
    apCostInput?: FeatRollAction['apCostInput'];
    /** Translation key of the uses selector; without it one use is spent per confirmation. */
    usesLabel?: string | undefined;
    /** Uses that can still be spent (ammo and Luck already accounted for). */
    maxUses: number;
    ammoCount: number;
    currentLuck: number;
    onConfirm: (uses: number, apPerUse: number) => void;
}

/** Choices for a value the AP cost depends on (a target's Defense). */
const AP_INPUT_VALUES = [1, 2, 3, 4, 5, 6];

/**
 * Confirmation of a perk action in the damage popup: how many uses to spend, if the action allows
 * several, and what they cost against what is left. Only d20s may be paid by giving the GM AP,
 * so uses the group pool cannot pay cannot be confirmed.
 */
function RollActionPopup({
    onClose,
    title,
    content,
    cost,
    apCostInput,
    usesLabel,
    maxUses,
    ammoCount,
    currentLuck,
    onConfirm,
}: Readonly<RollActionPopupProps & { onClose: () => void }>) {
    const { t } = useTranslation();
    const groupAp = useGroupAp();
    const [uses, setUses] = useState(1);
    const [inputValue, setInputValue] = useState(1);

    const ammo = (cost.ammo ?? 0) * uses;
    const luck = (cost.luck ?? 0) * uses;
    const apPerUse = apCostInput ? apCostInput.getCost(inputValue) : (cost.ap ?? 0);
    const ap = apPerUse * uses;

    return (
        <BasePopup
            title={title}
            onConfirm={() => {
                onConfirm(uses, apPerUse);
                onClose();
            }}
            confirmDisabled={!groupAp.canPay(ap)}
            onClose={onClose}
        >
            <hr />
            <p className="text-pre-line">{content}</p>
            {usesLabel && maxUses > 1 && (
                <div className="row dice-popup__cost-row">
                    <span>{t(usesLabel)}:</span>
                    <select
                        value={uses}
                        onChange={e => setUses(parseInt(e.target.value))}
                        className="dice-popup__select dice-popup__select--compact"
                    >
                        {Array.from({ length: maxUses }, (_, i) => (
                            <option key={i + 1} value={i + 1}>
                                {i + 1}
                            </option>
                        ))}
                    </select>
                </div>
            )}
            {apCostInput && (
                <div className="row dice-popup__cost-row">
                    <span>{t(apCostInput.label)}:</span>
                    <select
                        value={inputValue}
                        onChange={e => setInputValue(parseInt(e.target.value))}
                        className="dice-popup__select dice-popup__select--compact"
                    >
                        {AP_INPUT_VALUES.map(value => (
                            <option key={value} value={value}>
                                {value}
                            </option>
                        ))}
                    </select>
                </div>
            )}
            <div className="dice-popup__costs dice-popup__costs--close">
                {(cost.ap !== undefined || apCostInput) && <ApCostRow ap={ap} />}
                {cost.ammo !== undefined && (
                    <div className="row dice-popup__cost-row">
                        <span>{t('ammo')}:</span>
                        <span>
                            {ammo} / {ammoCount}
                        </span>
                    </div>
                )}
                {cost.luck !== undefined && (
                    <div className="row dice-popup__cost-row">
                        <span>{t('luck')}:</span>
                        <span>
                            {luck} / {currentLuck}
                        </span>
                    </div>
                )}
            </div>
        </BasePopup>
    );
}

export default RollActionPopup;
