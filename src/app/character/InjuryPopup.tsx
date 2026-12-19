import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { INJURY_KIND, InjuryKind } from '@/features/character/model/injuries.ts';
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

/**
 * One body location, in sections with their own actions: the Power Armor piece mounted on it,
 * when there is one (its HP and damaged state), then its injury (at most one): the penalty it
 * imposes, its state, and Add, Treat/Reopen, Heal. The footer only closes.
 */
function InjuryPopup({ location, onClose }: Readonly<InjuryPopupProps>) {
    const { t } = useTranslation();
    const { character, updateCharacter, readOnly } = useCharacter();
    const injury = character.injuries.find(i => i.location === location);
    const armorPiece = character.powerArmor.pieces[location];

    const addInjury = () =>
        updateCharacter(prev =>
            prev.injuries.some(i => i.location === location)
                ? {}
                : { injuries: [...prev.injuries, { location, treated: false }] },
        );
    const setTreated = (treated: boolean) =>
        updateCharacter(prev => ({
            injuries: prev.injuries.map(i => (i.location === location ? { ...i, treated } : i)),
        }));
    const heal = () =>
        updateCharacter(prev => ({
            injuries: prev.injuries.filter(i => i.location !== location),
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
                <div className="stack injury-popup__injury">
                    <p className="injury-popup__penalty">{t(PENALTY_KEY[INJURY_KIND[location]])}</p>
                    <p className={`injury-popup__state${stateClass}`}>
                        {injury && (
                            <i
                                className={`fas ${injury.treated ? 'fa-bandage' : 'fa-droplet'}`}
                                aria-hidden="true"
                            />
                        )}{' '}
                        {t(stateKey)}
                    </p>
                    {actions && <div className="injury-popup__actions">{actions}</div>}
                </div>
            </div>
        </BasePopup>
    );
}

export default InjuryPopup;
