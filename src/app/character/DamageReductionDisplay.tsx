import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { DamageType, GenericBodyPart } from '@/features/item/types.ts';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import InjuryPopup from '@/app/character/InjuryPopup.tsx';
import { getInjuryLocations } from '@/features/character/model/injuries.ts';
import './DamageReductionDisplay.css';

/**
 * Component to display damage reduction stats by body part
 * Shows physical, energy, and radiation resistance for each body part
 * For Mr Handy, shows robot-specific parts (robotPartOptics, body, arms, propulsors)
 */
function DamageReductionDisplay() {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const { open } = usePopup();
    const characterIcon = character.origin.characterSvg;

    const isMrHandy = character.origin.id === 'mrHandy';

    // Get body parts to display based on origin
    const getBodyPartsToDisplay = (): { key: GenericBodyPart; className: string }[] => {
        if (isMrHandy) {
            // TODO handle other type of robots when introduced
            // Mr Handy has 4 robot parts with unique locations
            return [
                { key: 'robotPartOptics', className: 'leftArm' }, // Top-left position
                { key: 'robotPartBody', className: 'rightArm' }, // Top-right position
                { key: 'robotPartArms', className: 'leftLeg' }, // Bottom-left position
                { key: 'robotPartThrusters', className: 'rightLeg' }, // Bottom-right position
            ];
        }

        return Array.from(character.origin.bodyParts, part => ({
            key: part,
            className: part,
        }));
    };

    const bodyParts = getBodyPartsToDisplay();

    return (
        <div
            className={`activeApparel row l-spaceAround ${isMrHandy ? 'activeApparel--mrhandy' : ''}`}
        >
            {bodyParts.map(({ key, className }) => (
                <div
                    key={key}
                    className={`apparel-stat ${className}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => open(InjuryPopup, { location: key })}
                    onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            open(InjuryPopup, { location: key });
                        }
                    }}
                >
                    <div>{t(key)}</div>
                    <InjuryMarker location={key} />
                    <div className="row no-gap">
                        <DREntry locationKey={key} damageType="physical" />
                        <DREntry locationKey={key} damageType="energy" />
                        <DREntry locationKey={key} damageType="radiation" />
                    </div>
                    <ArmorPieceHp location={key} />
                </div>
            ))}
            <PoisonDR />
            <div
                className={`apparel-vaultboy themed-svg ${isMrHandy ? 'apparel-mrhandy' : ''}`}
                data-icon={characterIcon}
            ></div>
        </div>
    );
}

/** Poison DR: one value for the whole body, in the top-right corner. */
function PoisonDR() {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const value = character.poisonResistance;
    const label = `${t('poison')}: ${value === Infinity ? t('immune') : value}`;
    return (
        // Built like a location box: filled header (the skull), one resistance cell below
        <div className="apparel-stat apparel-stat--poison" title={label} aria-label={label}>
            <div>
                <i className="fas fa-skull-crossbones" aria-hidden="true" />
            </div>
            <div className="apparel-stat__cell">
                <span className="apparel-stat__value">
                    {value === Infinity ? (
                        <i className="fas fa-infinity" aria-hidden="true" />
                    ) : (
                        value
                    )}
                </span>
            </div>
        </div>
    );
}

/**
 * Badge on the location's corner: an open injury in full, a treated one dimmed. Mr Handy's arms
 * show the worst of their injuries, with how many arms are injured when more than one.
 */
function InjuryMarker({ location }: Readonly<{ location: GenericBodyPart }>) {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const parts = getInjuryLocations(location);
    const injuries = character.injuries.filter(i => parts.includes(i.location));
    if (injuries.length === 0) {
        return null;
    }
    const treated = injuries.every(i => i.treated);
    return (
        <span
            className={`apparel-stat__injury${treated ? ' is-treated' : ''}`}
            title={`${t(treated ? 'injuryTreated' : 'injuryOpen')}${injuries.length > 1 ? ` (${injuries.length})` : ''}`}
        >
            {/* Droplet when open, bandage when treated: shapes differ, not only colors */}
            <i className={`fas ${treated ? 'fa-bandage' : 'fa-droplet'}`} aria-hidden="true" />
            {injuries.length > 1 && injuries.length}
        </span>
    );
}

/** Health points of the Power Armor piece on the location; nothing without one. */
function ArmorPieceHp({ location }: Readonly<{ location: GenericBodyPart }>) {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const piece = character.powerArmor.pieces[location];
    if (!piece) {
        return null;
    }
    const title = `${t(piece.id)}: ${t('hp')} ${piece.hp}/${piece.maxHp}${
        piece.broken ? ` (${t('armorPieceBroken')})` : ''
    }`;
    return (
        <div className={`apparel-stat__armor${piece.broken ? ' is-broken' : ''}`} title={title}>
            <span className="apparel-stat__armor-value">
                {/* Shield-heart: the piece's own HP. Broken: a wrench, not only a color */}
                <i
                    className={`fas ${piece.broken ? 'fa-wrench' : 'fa-shield-heart'}`}
                    aria-hidden="true"
                />
                {piece.hp}/{piece.maxHp}
            </span>
        </div>
    );
}

const DREntry = ({
    locationKey,
    damageType,
}: {
    locationKey: GenericBodyPart;
    damageType: DamageType;
}) => {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const damageReduction = character.locationsDR;

    // Helper function to format DR value (show "Immune" for Infinity)
    const formatDR = (value: number) => {
        if (value === Infinity) {
            return t('immune');
        }
        return value;
    };

    const getIcon = (damageType: DamageType) => {
        switch (damageType) {
            case 'physical':
                return 'fa-shield-halved';
            case 'energy':
                return 'fa-bolt';
            case 'radiation':
                return 'fa-radiation';
        }
    };

    return (
        <div className="stack no-gap l-centered apparel-stat__cell">
            <i
                className={`fas ${getIcon(damageType)} apparel-stat__icon`}
                title={t(damageType)}
            ></i>
            <span className="apparel-stat__value">
                {(() => {
                    const val = damageReduction[locationKey][damageType];
                    return val === Infinity ? (
                        <i
                            className="fas fa-infinity"
                            aria-label={t('immune')}
                            title={t('immune')}
                        />
                    ) : (
                        formatDR(val)
                    );
                })()}
            </span>
        </div>
    );
};

export default DamageReductionDisplay;
