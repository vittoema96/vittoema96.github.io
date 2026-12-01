import { CharacterItem } from '@/features/character/model/types.ts';
import { useTranslation } from 'react-i18next';
import { aid } from '@/data';

import { isType } from '@/features/item/utils.ts';
import { itemIconStyle } from '@/app/inventory/itemIcons.ts';

/**
 * Aid-specific content renderer
 * Displays consumable item effects and stats
 */
interface AidContentProps {
    characterItem: CharacterItem
}
function AidContent({ characterItem }: Readonly<AidContentProps>) {

    const { t } = useTranslation();

    // TODO no need for isType once characterItem.id becomes the correct type (i guess)
    const itemData = aid[characterItem.id]
    if(!isType(itemData, "aid"))
    { return null }

    // Determine specific effect stats
    const getSpecificEffectStat = () => {
        if (itemData.HP_GAIN) {
            return {
                label: 'HP',
                value: `+${itemData.HP_GAIN}`,
                key: 'HP_GAIN'
            }
        }
        if (itemData.DURATION) {
            return {
                label: 'Duration',
                value: t(itemData.DURATION),
                key: 'DURATION'
            }
        }
        return null
    }

    const getSecondaryEffectStat = () => {
        if (itemData.RADIOACTIVE) {
            return {
                label: 'Radioactive',
                value: itemData.RADIOACTIVE,
                key: 'RADIOACTIVE'
            }
        }
        if (itemData.ADDICTIVE) {
            return {
                label: 'Addictive',
                value: itemData.ADDICTIVE,
                key: 'ADDICTIVE'
            }
        }
        return null
    }

    const specificEffect = getSpecificEffectStat()
    const secondaryEffect = getSecondaryEffectStat()

    return (
        <section>
            <div className="row l-spaceBetween">
                <div
                    className="card-aid-image themed-svg"
                    data-icon={itemData.CATEGORY}
                    style={itemIconStyle(`aid:${itemData.CATEGORY}`)}
                ></div>

                <span className="h5 js-cardAid-effect">{t(`${itemData.ID}Effect`, {defaultValue: ''})}</span>

                <section>
                    {specificEffect && (
                        <div className="js-cardAid-hpStat card-stat">
                            <div className="js-cardAid-specificEffect">{specificEffect.label}</div>
                            <div className="js-cardAid-specificEffectVal">{specificEffect.value}</div>
                        </div>
                    )}

                    {secondaryEffect && (
                        <div className="card-stat">
                            <div className="js-cardAid-specificEffect2">{secondaryEffect.label}</div>
                            <div className="js-cardAid-specificEffectVal2">{secondaryEffect.value}</div>
                        </div>
                    )}
                </section>
            </div>
        </section>
    )
}

export default AidContent
