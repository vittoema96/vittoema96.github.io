import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import { getFaceClass } from '@/app/dice/dice.tsx';
import { SoundManager } from '@/services/SoundManager.ts';

interface MeltdownPopupProps {
    diceCount: number;
    /** Called on the roll: rolling uses Meltdown for this weapon even if not confirmed */
    onRoll: () => void;
    onClose: () => void;
}

/** Meltdown perk: roll the explosion dice; each 3 or 4 is one effect and one damage. */
function MeltdownPopup({ diceCount, onRoll, onClose }: Readonly<MeltdownPopupProps>) {
    const { t } = useTranslation();
    const [values, setValues] = useState<number[]>([]);
    const hasRolled = values.length > 0;
    const effectCount = values.filter(roll => roll === 3 || roll === 4).length;

    const roll = () => {
        SoundManager.playDiceRoll(diceCount);
        setValues(Array.from({ length: diceCount }, () => Math.floor(Math.random() * 6) + 1));
        onRoll();
    };

    return (
        <BasePopup
            title="meltdownTitle"
            onClose={onClose}
            onConfirm={hasRolled ? () => {} : undefined}
            footerChildren={
                !hasRolled && (
                    <Button variant="primary" grow onClick={roll}>
                        {t('roll')}
                    </Button>
                )
            }
        >
            <p>{t('meltdownRollDice', { diceCount })}</p>
            <div className="meltdown-popup__dice">
                {Array.from({ length: diceCount }, (_, index) => {
                    const value = values[index];
                    const faceClass = value ? getFaceClass(value) : null;
                    return (
                        <div key={index} className={`d6-dice dice ${faceClass ?? ''}`}>
                            {faceClass ? '' : '?'}
                        </div>
                    );
                })}
            </div>
            {hasRolled && (
                <p className="text-bold">
                    {t('meltdownResult', { effectCount, totalDamage: effectCount })}
                </p>
            )}
        </BasePopup>
    );
}

export default MeltdownPopup;
