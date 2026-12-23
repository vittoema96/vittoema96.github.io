import { useTranslation } from 'react-i18next';
import { Icon } from '@iconify/react/offline';
import { BUNDLED_ICONS } from '@/shared/ui/bundledIcons.ts';
import type { WeaponStats } from '@/app/dice/useWeaponStats.ts';

/** Returns signed number */
const formatSignedNumber = (val: number): string => {
    return val > 0 ? `+${val}` : `${val}`;
};

const RANGE_SQUARES: Record<string, string> = {
    rangeR: '1 sq',
    rangeC: '1-6 sq',
    rangeM: '7-12 sq',
    rangeL: '13-20 sq',
    rangeE: '21+ sq',
};

/**
 * Weapon card body: skill and ammo, icon, damage, fire rate and range.
 */
function WeaponContent({ stats }: Readonly<{ stats: WeaponStats }>) {
    const { t } = useTranslation();
    const { itemData, targetNumber, critThreshold, damageBonus, fireRateBonus } = stats;
    const { ammoCount, hasAmmo, ammoPerShot } = stats;

    const damageDisplay =
        damageBonus !== 0
            ? `(${itemData.DAMAGE_RATING}${formatSignedNumber(damageBonus)})`
            : `${itemData.DAMAGE_RATING}`;

    const fireRateDisplay =
        fireRateBonus !== 0
            ? `(${itemData.FIRE_RATE}${formatSignedNumber(fireRateBonus)})`
            : `${itemData.FIRE_RATE}`;

    return (
        <div className="card-weapon-stats card-weapon-stats--3col">
            {/* Column 1 - Skill & Ammo */}
            <div className="card-weapon-stats__column">
                <div className="card-stat-compact">
                    <i className="fas fa-bullseye" title={t(itemData.CATEGORY)}></i>
                    <div className="card-stat-compact__values">
                        <div className="card-stat-compact__meta">{t(itemData.CATEGORY)}</div>
                        <div title={t('target')}>
                            <i className="fas fa-crosshairs"></i> {targetNumber}
                        </div>
                        <div title={t('crit')}>
                            <i className="fas fa-location-crosshairs"></i> {critThreshold}
                        </div>
                    </div>
                </div>
                <div className="card-stat-compact">
                    <Icon
                        icon={BUNDLED_ICONS['mdi:ammunition']}
                        className="card-stat-compact__iconify"
                    />
                    <div className="card-stat-compact__values">
                        {itemData.AMMO_TYPE !== 'na' && (
                            <div className="card-stat-compact__meta">
                                {t(itemData.AMMO_TYPE === 'self' ? 'quantity' : itemData.AMMO_TYPE)}
                            </div>
                        )}
                        <div
                            className={`card-stat-compact__value${hasAmmo ? '' : ' text-failure'}`}
                        >
                            {itemData.AMMO_TYPE === 'na' ? '-' : ammoCount}
                            {itemData.AMMO_TYPE !== 'na' && ammoPerShot > 1 && (
                                <span className="card-stat-compact__secondary">
                                    {' '}
                                    (-{ammoPerShot})
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Column 2 - Weapon Icon */}
            <div
                className="card-weapon-image--compact themed-svg"
                data-icon={itemData.CATEGORY}
            ></div>

            {/* Column 3 - Damage, Fire Rate, Range */}
            <div className="card-weapon-stats__column">
                <div className="card-stat-compact">
                    <i className="fas fa-burst" title={t('damage')}></i>
                    <div className="card-stat-compact__values">
                        <div>{damageDisplay}d6</div>
                        <div className="card-stat-compact__secondary">
                            {itemData.DAMAGE_TYPES.map(dt => t(dt)).join(', ')}
                        </div>
                    </div>
                </div>
                <div className="card-stat-compact">
                    <div className="card-stat-compact__icon-group" title={t('fireRate')}>
                        <Icon
                            icon={BUNDLED_ICONS['mdi:bullet']}
                            className="card-stat-compact__iconify card-stat-compact__iconify--group"
                        />
                        <i className="fas fa-plus"></i>
                    </div>
                    <div className="card-stat-compact__value">{fireRateDisplay}</div>
                </div>
                <div className="card-stat-compact">
                    <i className="fas fa-arrows-left-right" title={t('range')}></i>
                    <div className="card-stat-compact__values">
                        <div>{t(`${itemData.RANGE}Full`)}</div>
                        <div className="card-stat-compact__secondary">
                            {RANGE_SQUARES[itemData.RANGE]}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default WeaponContent;
