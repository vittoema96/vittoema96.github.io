import { useTranslation } from 'react-i18next';
import { useOptionalParty } from '@/app/party/PartyProvider.tsx';

export type GroupApPool = {
    /** AP in the group pool, or null outside PartyProvider (popups rendered alone, as in tests). */
    available: number | null;
    /** Most AP the pool can hold (no limit outside PartyProvider). */
    max: number;
    /** Whether the pool holds `ap`. Always true outside PartyProvider. */
    canPay: (ap: number) => boolean;
    /** Takes AP out of the pool (it stops at 0). */
    spend: (ap: number) => void;
    /** Adds AP to the pool (it stops at the maximum). */
    gain: (ap: number) => void;
};

/**
 * The group AP pool, as every AP spend and gain uses it. Only d20s bought for a test may cost
 * more than the pool holds (the rest is given to the GM); every other spend needs `canPay`.
 */
export function useGroupAp(): GroupApPool {
    const party = useOptionalParty();
    const available = party ? party.pool.groupAP : null;
    return {
        available,
        max: party?.maxGroupAP ?? Infinity,
        canPay: ap => available === null || ap <= available,
        spend: ap => {
            if (ap > 0) {
                party?.adjust('groupAP', -ap);
            }
        },
        gain: ap => {
            if (ap > 0) {
                party?.adjust('groupAP', ap);
            }
        },
    };
}

/** "AP: cost / pool" in the costs of a popup; the cost is highlighted when the pool is short. */
export function ApCostRow({ ap, warn = true }: Readonly<{ ap: number; warn?: boolean }>) {
    const { t } = useTranslation();
    const { available } = useGroupAp();
    return (
        <div className="row dice-popup__cost-row">
            <span>{t('ap')}:</span>
            <span
                className={
                    warn && available !== null && ap > available ? 'text-warning' : undefined
                }
            >
                {ap}
                {available !== null && ` / ${available}`}
            </span>
        </div>
    );
}
