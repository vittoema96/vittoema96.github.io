import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GenericPopupProps } from '@/shared/ui/types.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { DiceProps } from '@/app/dice/dice.tsx';
import { SoundManager } from '@/services/SoundManager.ts';

interface NdXPopupProps extends GenericPopupProps {
    diceMaxValue: number;
    diceClass: React.ComponentType<DiceProps>;

    diceCount: number | undefined;
    title: string;
    description?: string | undefined;

    renderSection?: (diceValues: number[], hasRolled: boolean) => React.ReactNode;

    /** Called when the dice are rolled, before any confirmation. */
    onRoll?: ((diceValues: number[]) => void) | undefined;
    onConfirm: (diceValues: number[]) => void;
}

/**
 * Generic N d6 popup for rolling multiple d6 dice
 * Used for various game mechanics that require rolling combat dice
 */
function NdXPopup({
    diceMaxValue,
    diceClass: DiceClass,
    diceCount,
    title,
    description,
    renderSection,
    onClose,
    onRoll,
    onConfirm,
}: Readonly<NdXPopupProps>) {
    const { t } = useTranslation();

    const [diceNumber, setDiceNumber] = useInputNumberState(diceCount ?? 2);
    const [diceValues, setDiceValues] = useState<number[]>([]);
    const [hasRolled, setHasRolled] = useState<boolean>(false);

    // Handle roll
    const handleRoll = () => {
        SoundManager.playDiceRoll(Number(diceNumber));
        const rolls = Array.from({ length: Number(diceNumber) }, () => {
            return Math.floor(Math.random() * diceMaxValue) + 1;
        });
        setDiceValues(rolls);
        setHasRolled(true);
        onRoll?.(rolls);
    };

    // Handle confirm (call onResult callback if provided)
    const handleConfirm = () => {
        if (onConfirm && hasRolled) {
            onConfirm(diceValues);
        }
    };

    return (
        <BasePopup
            title={title}
            confirmLabel={'confirm'}
            onConfirm={hasRolled ? handleConfirm : undefined}
            footerChildren={
                !hasRolled && (
                    <Button variant="primary" grow onClick={handleRoll}>
                        {t('roll')}
                    </Button>
                )
            }
            onClose={onClose}
        >
            {description && <p className="dice-description">{description}</p>}

            {diceCount === undefined && (
                <FormGrid>
                    <Field label={t('diceToRoll')} htmlFor="ndx-dice-count">
                        <input
                            id="ndx-dice-count"
                            type="number"
                            min={1}
                            max={54} // on small devices it's the max with no overflow
                            defaultValue={diceNumber}
                            disabled={hasRolled}
                            onChange={e => setDiceNumber(e.target.value)}
                        />
                    </Field>
                </FormGrid>
            )}

            <div className="ndx-popup__dice">
                {Array.from({ length: Number(diceNumber) }, (_, i) => (
                    <DiceClass
                        value={diceValues[i] ?? '?'}
                        key={i}
                        isActive={false}
                        isRerolled={true}
                    />
                ))}
            </div>

            {renderSection?.(diceValues, hasRolled)}
        </BasePopup>
    );
}

export default NdXPopup;
