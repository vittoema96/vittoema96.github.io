import { useTranslation } from 'react-i18next';
import { GenericPopupProps } from '@/shared/ui/types.ts';
import { D6Dice } from '@/app/dice/dice.tsx';
import NdXPopup from '@/app/dice/NdXPopup.tsx';

export type ResultDisplay = 'damage' | 'effects' | 'both';

export interface Nd6PopupProps extends GenericPopupProps {
    diceCount?: number | undefined;
    title: string;
    description?: string | undefined;
    resultDisplay?: ResultDisplay;
    /** Replaces the damage and effect totals with a text of its own. */
    resultText?: ((result: { totalDamage: number; totalEffects: number }) => string) | undefined;
    /** Called when the dice are rolled, before any confirmation. */
    onRoll?: (() => void) | undefined;
    onResult?: (result: { totalDamage: number; totalEffects: number; rolls: number[] }) => void;
}

/**
 * Generic N d6 popup for rolling multiple d6 dice
 * Used for various game mechanics that require rolling combat dice
 */

function Nd6Popup({
    onClose,
    diceCount,
    title,
    description,
    resultDisplay = 'both',
    resultText,
    onRoll,
    onResult = _ => {},
}: Readonly<Nd6PopupProps>) {
    const { t } = useTranslation();

    const getTotalDamage = (diceValues: number[]) => {
        return (
            diceValues.filter(v => v <= 4).length + // 5 & 6 are blanks
            diceValues.filter(v => v === 2).length
        ); // 2 is 2 damage, the rest is 1
    };

    const getTotalEffects = (diceValues: number[]) => {
        return diceValues.filter(v => v === 3 || v === 4).length;
    };

    const onConfirm = (diceValues: number[]) => {
        if (onResult) {
            onResult({
                totalDamage: getTotalDamage(diceValues),
                totalEffects: getTotalEffects(diceValues),
                rolls: diceValues,
            });
        }
    };

    const renderSection = (diceValues: number[], hasRolled: boolean) => {
        if (hasRolled && resultText) {
            const totals = {
                totalDamage: getTotalDamage(diceValues),
                totalEffects: getTotalEffects(diceValues),
            };
            return <p className="text-bold dice-description">{resultText(totals)}</p>;
        }
        return (
            hasRolled && (
                <div className="dice-summary">
                    {(resultDisplay === 'damage' || resultDisplay === 'both') && (
                        <div>
                            {t('totalDamage')}: {getTotalDamage(diceValues)}
                        </div>
                    )}
                    {(resultDisplay === 'effects' || resultDisplay === 'both') && (
                        <div>
                            {t('totalEffects')}: {getTotalEffects(diceValues)}
                        </div>
                    )}
                </div>
            )
        );
    };
    return (
        <NdXPopup
            diceMaxValue={6}
            diceClass={D6Dice}
            diceCount={diceCount}
            title={title}
            description={description}
            renderSection={renderSection}
            onRoll={onRoll && (() => onRoll())}
            onConfirm={onConfirm}
            onClose={onClose}
        />
    );
}

export default Nd6Popup;
