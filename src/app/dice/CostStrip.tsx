import { useTranslation } from 'react-i18next';

interface Cost {
    /** Translation key of the resource. */
    id: 'ammo' | 'ap' | 'luck';
    cost: number;
    /** What the player has now; null when unknown (no group pool), then only the cost shows. */
    available: number | null;
    /** The missing part is given to the GM (AP of d20s), so running short is only a warning. */
    restToGm?: boolean;
    /** What the roll gives, when it costs nothing. Negative when a gain already added shrinks. */
    gain?: number;
    /** The most the resource can reach with the gain. */
    max?: number;
}

/** What a roll spends or gives, one cell per resource: "24 → 23", or just what is left. */
function CostStrip({ costs }: Readonly<{ costs: Cost[] }>) {
    const { t } = useTranslation();
    return (
        <div className="cost-strip">
            {costs.map(({ id, cost, available, restToGm, gain = 0, max = Infinity }) => {
                const missing = available === null ? 0 : Math.max(0, cost - available);
                const state = missing > 0 ? (restToGm ? 'warning' : 'failure') : undefined;
                let text: string | number;
                if (available === null) {
                    const change = gain - cost;
                    text = change > 0 ? `+${change}` : change < 0 ? `−${-change}` : 0;
                } else if (missing > 0 && !restToGm) {
                    text = `${available} − ${cost}`;
                } else if (cost > 0 || gain !== 0) {
                    const after = available - cost + missing + gain;
                    text = `${available} → ${Math.max(0, Math.min(max, after))}`;
                } else {
                    text = available;
                }
                return (
                    <div
                        key={id}
                        data-cost={id}
                        className={`cost-strip__cell${cost > 0 || gain !== 0 ? ' cost-strip__cell--changed' : ''}`}
                    >
                        <span className="cost-strip__label">{t(id)}</span>
                        <span className={state && `text-${state}`}>{text}</span>
                        {missing > 0 && restToGm && (
                            <span className="cost-strip__label text-warning">
                                {t('rollApToGm', { ap: missing })}
                            </span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export default CostStrip;
