import { useTranslation } from 'react-i18next';
import type { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import type { Side } from '@/features/item/types.ts';
import { itemIconStyle } from '@/app/inventory/itemIcons.ts';

/**
 * Apparel card body: damage resistances, icon and locations covered.
 */
function ApparelContent({ data, side }: Readonly<{ data: ApparelItem; side?: Side | undefined }>) {
    const { t } = useTranslation();
    const isRobotPart = data.CATEGORY === 'robotPart';

    return (
        <div className="card-apparel-stats card-apparel-stats--3col">
            {/* Column 1 - Damage Resistances */}
            <div className="card-apparel-stats__column">
                <div className="card-stat-compact" title={t('physical')}>
                    <i className="fas fa-shield-halved"></i>
                    <div className="card-stat-compact__value">{data.PHYSICAL_RES}</div>
                </div>
                <div className="card-stat-compact" title={t('energy')}>
                    <i className="fas fa-bolt"></i>
                    <div className="card-stat-compact__value">{data.ENERGY_RES}</div>
                </div>
                <div className="card-stat-compact" title={t('radiation')}>
                    <i className="fas fa-radiation"></i>
                    <div className="card-stat-compact__value">
                        {isRobotPart ? t('immune') : data.RADIATION_RES}
                    </div>
                </div>
            </div>

            {/* Column 2 - Apparel Icon */}
            <div
                className="card-apparel-image--compact themed-svg"
                data-icon={data.CATEGORY}
                style={itemIconStyle(`apparel:${data.CATEGORY}`)}
            ></div>

            {/* Column 3 - Locations Covered */}
            <div className="card-apparel-stats__column">
                <div className="card-apparel-stats__locations">
                    <i className="fas fa-user" title={t('protects')}></i>
                    <div className="card-apparel-stats__locations-list">
                        {data.LOCATIONS_COVERED?.map(location => {
                            const locationText = t(location, {
                                variation: side ? t(side) : '',
                            });
                            return <span key={locationText}>{locationText}</span>;
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ApparelContent;
