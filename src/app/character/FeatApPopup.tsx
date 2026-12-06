import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import { ApCostRow, useGroupAp } from '@/app/party/groupAp.tsx';
import type { FeatApOption } from '@/features/character/feats/types.ts';

export interface FeatApPopupProps {
    title: string;
    options: FeatApOption[];
    onConfirm: (ap: number) => void;
}

/**
 * Spending AP on a perk outside the dice popups: what it does and its AP against the group pool.
 * With several options (more AP, more effect) the player picks one. Only d20s may be paid by
 * giving the GM AP, so an option the pool cannot pay cannot be confirmed.
 */
function FeatApPopup({
    onClose,
    title,
    options,
    onConfirm,
}: Readonly<FeatApPopupProps & { onClose: () => void }>) {
    const { t } = useTranslation();
    const groupAp = useGroupAp();
    const [index, setIndex] = useState(0);
    const option = options[index] ?? options[0]!;

    return (
        <BasePopup
            title={title}
            onConfirm={() => {
                onConfirm(option.ap);
                onClose();
            }}
            confirmDisabled={!groupAp.canPay(option.ap)}
            onClose={onClose}
        >
            <hr />
            <p className="text-pre-line">{t(option.text, option.values ?? {})}</p>
            {options.length > 1 && (
                <div className="row dice-popup__cost-row">
                    <select
                        value={index}
                        onChange={e => setIndex(parseInt(e.target.value))}
                        className="dice-popup__select dice-popup__select--compact"
                        aria-label={t('ap')}
                    >
                        {options.map((o, i) => (
                            <option key={`${o.ap}-${o.text}`} value={i}>
                                {o.ap} {t('ap')}
                            </option>
                        ))}
                    </select>
                </div>
            )}
            <div className="dice-popup__costs dice-popup__costs--close">
                <ApCostRow ap={option.ap} />
            </div>
        </BasePopup>
    );
}

export default FeatApPopup;
