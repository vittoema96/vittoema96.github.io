import { useTranslation } from 'react-i18next';
import type { AidItem } from '@/features/item/types.ts';
import { itemIconStyle } from '@/app/inventory/itemIcons.ts';

/** The first stat box: HP gained, or the effect duration. */
function getSpecificEffectStat(data: AidItem) {
    if (data.HP_GAIN) {
        return { label: 'HP', value: `+${data.HP_GAIN}` };
    }
    if (data.DURATION) {
        return { label: 'Duration', value: data.DURATION, translate: true };
    }
    return null;
}

/** The second stat box: radiation, or addiction. */
function getSecondaryEffectStat(data: AidItem) {
    if (data.RADIOACTIVE) {
        return { label: 'Radioactive', value: String(data.RADIOACTIVE) };
    }
    if (data.ADDICTIVE) {
        return { label: 'Addictive', value: String(data.ADDICTIVE) };
    }
    return null;
}

/**
 * Aid card body: icon, effect text and the HP/duration and radiation/addiction stats.
 */
function AidContent({ data }: Readonly<{ data: AidItem }>) {
    const { t } = useTranslation();

    const specificEffect = getSpecificEffectStat(data);
    const secondaryEffect = getSecondaryEffectStat(data);

    return (
        <div className="row l-spaceBetween">
            <div
                className="card-aid-image themed-svg"
                data-icon={data.CATEGORY}
                style={itemIconStyle(`aid:${data.CATEGORY}`)}
            ></div>

            <span className="h5">{t(`${data.ID}Effect`, { defaultValue: '' })}</span>

            <section>
                {specificEffect && (
                    <div className="card-stat">
                        <div>{specificEffect.label}</div>
                        <div>
                            {specificEffect.translate
                                ? t(specificEffect.value)
                                : specificEffect.value}
                        </div>
                    </div>
                )}

                {secondaryEffect && (
                    <div className="card-stat">
                        <div>{secondaryEffect.label}</div>
                        <div>{secondaryEffect.value}</div>
                    </div>
                )}
            </section>
        </div>
    );
}

export default AidContent;
