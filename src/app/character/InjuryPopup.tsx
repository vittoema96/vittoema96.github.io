import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import {
    getInjuryLocations,
    INJURY_KIND,
    Injury,
    InjuryKind,
} from '@/features/character/model/injuries.ts';
import type { GenericBodyPart } from '@/features/item/types.ts';
import ArmorPieceControls from '@/app/character/ArmorPieceControls.tsx';
import './InjuryPopup.css';

const PENALTY_KEY: Readonly<Record<InjuryKind, string>> = {
    head: 'injuryPenaltyHead',
    torso: 'injuryPenaltyTorso',
    arm: 'injuryPenaltyArm',
    leg: 'injuryPenaltyLeg',
};

export interface InjuryPopupProps {
    location: GenericBodyPart;
    onClose: () => void;
}

/** Droplet when open, bandage when treated: shapes differ, not only colors. */
function InjuryIcon({ injury }: Readonly<{ injury: Injury }>) {
    return (
        <i className={`fas ${injury.treated ? 'fa-bandage' : 'fa-droplet'}`} aria-hidden="true" />
    );
}

/**
 * One body location, in sections with their own actions: the Power Armor piece mounted on it,
 * when there is one (its HP and damaged state), then its injury (at most one): the penalty it
 * imposes, its state, and Add, Treat/Reopen, Heal. Mr Handy's arms are injured one by one: a
 * button per arm picks the one the section shows. The footer only closes.
 */
function InjuryPopup({ location, onClose }: Readonly<InjuryPopupProps>) {
    const { t } = useTranslation();
    const { character, updateCharacter, readOnly } = useCharacter();
    const injuryLocations = getInjuryLocations(location);
    const injuryAt = (at: string) => character.injuries.find(i => i.location === at);
    // Opens on the first injured arm, if any
    const [selected, setSelected] = useState(
        () => injuryLocations.find(at => injuryAt(at)) ?? injuryLocations[0]!,
    );
    const injury = injuryAt(selected);
    const armorPiece = character.powerArmor.pieces[location];

    const addInjury = () =>
        updateCharacter(prev =>
            prev.injuries.some(i => i.location === selected)
                ? {}
                : { injuries: [...prev.injuries, { location: selected, treated: false }] },
        );
    const setTreated = (treated: boolean) =>
        updateCharacter(prev => ({
            injuries: prev.injuries.map(i => (i.location === selected ? { ...i, treated } : i)),
        }));
    const heal = () =>
        updateCharacter(prev => ({
            injuries: prev.injuries.filter(i => i.location !== selected),
        }));

    let actions = null;
    if (!readOnly) {
        actions = injury ? (
            <>
                <Button grow onClick={() => setTreated(!injury.treated)}>
                    {t(injury.treated ? 'injuryReopen' : 'injuryTreat')}
                </Button>
                <Button grow onClick={heal}>
                    {t('injuryHeal')}
                </Button>
            </>
        ) : (
            <Button variant="primary" grow onClick={addInjury}>
                {t('injuryAdd')}
            </Button>
        );
    }

    let stateKey = 'injuryNone';
    let stateClass = '';
    if (injury) {
        stateKey = injury.treated ? 'injuryTreated' : 'injuryOpen';
        stateClass = injury.treated ? ' is-treated' : ' is-open';
    }

    return (
        <BasePopup title={location} onClose={onClose}>
            <div className="stack injury-popup">
                {armorPiece && <ArmorPieceControls piece={armorPiece} />}
                {injuryLocations.length > 1 && (
                    <div className="injury-popup__parts">
                        {injuryLocations.map(part => {
                            const partInjury = injuryAt(part);
                            return (
                                <Button
                                    key={part}
                                    size="s"
                                    grow
                                    active={selected === part}
                                    aria-pressed={selected === part}
                                    onClick={() => setSelected(part)}
                                >
                                    {t(part)}
                                    {partInjury && (
                                        <span
                                            className={`injury-popup__part-state${partInjury.treated ? ' is-treated' : ' is-open'}`}
                                        >
                                            {' '}
                                            <InjuryIcon injury={partInjury} />
                                        </span>
                                    )}
                                </Button>
                            );
                        })}
                    </div>
                )}
                <div className="stack injury-popup__injury">
                    <p className="injury-popup__penalty">{t(PENALTY_KEY[INJURY_KIND[selected]])}</p>
                    <p className={`injury-popup__state${stateClass}`}>
                        {injury && <InjuryIcon injury={injury} />} {t(stateKey)}
                    </p>
                    {actions && <div className="injury-popup__actions">{actions}</div>}
                </div>
            </div>
        </BasePopup>
    );
}

export default InjuryPopup;
