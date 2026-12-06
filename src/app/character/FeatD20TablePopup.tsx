import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { D20Dice } from '@/app/dice/dice.tsx';
import { ApCostRow, useGroupAp } from '@/app/party/groupAp.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import { SoundManager } from '@/services/SoundManager.ts';

export interface FeatD20TablePopupProps {
    title: string;
    luckCost: number;
    maxApDice: number;
    results: { upTo: number; text: string }[];
}

/**
 * A perk that rolls d20s on its own table (Miss Fortune): pick the extra d20s bought with AP,
 * then one roll spends the Luck and the AP and shows what each die does.
 */
function FeatD20TablePopup({
    onClose,
    title,
    luckCost,
    maxApDice,
    results,
}: Readonly<FeatD20TablePopupProps & { onClose: () => void }>) {
    const { t } = useTranslation();
    const groupAp = useGroupAp();
    const { showAlert } = usePopup();
    const { character, updateCharacter } = useCharacter();
    const [apDice, setApDice] = useState(0);
    const [rolls, setRolls] = useState<{ id: number; value: number }[]>([]);
    const hasRolled = rolls.length > 0;
    // These d20s are not bought for a test: only the group pool can pay them, not the GM
    const affordableApDice = Math.min(maxApDice, groupAp.available ?? maxApDice);

    const getResult = (roll: number) => results.find(row => roll <= row.upTo)?.text ?? '';

    const roll = () => {
        if (character.currentLuck < luckCost) {
            showAlert(t('notEnoughLuckAlert'));
            return;
        }
        updateCharacter(prev => ({
            currentLuck: Math.max(0, calculateCharacter(prev).currentLuck - luckCost),
        }));
        groupAp.spend(apDice);
        const count = 1 + apDice;
        SoundManager.playDiceRoll(count);
        setRolls(
            Array.from({ length: count }, (_, id) => ({
                id,
                value: Math.floor(Math.random() * 20) + 1,
            })),
        );
    };

    return (
        <BasePopup
            title={title}
            // Its own button: the popup stays open to show the results
            footerChildren={
                !hasRolled && (
                    <Button variant="primary" grow onClick={roll}>
                        {t('roll')}
                    </Button>
                )
            }
            onClose={onClose}
        >
            {!hasRolled && affordableApDice > 0 && (
                <div className="row dice-popup__cost-row">
                    <span>{t('extraD20')}</span>
                    <Stepper
                        label={t('extraD20')}
                        value={apDice}
                        min={0}
                        max={affordableApDice}
                        onChange={setApDice}
                    />
                </div>
            )}
            {hasRolled && (
                <div className="stack">
                    {rolls.map(({ id, value }) => (
                        <div key={id} className="row">
                            <D20Dice value={value} isActive={false} isRerolled={false} />
                            <span>{t(getResult(value))}</span>
                        </div>
                    ))}
                </div>
            )}
            <div className="dice-popup__costs dice-popup__costs--ranged">
                <ApCostRow ap={apDice} warn={false} />
                <div className="row dice-popup__cost-row">
                    <span>{t('luck')}:</span>
                    <span>
                        {luckCost} / {character.currentLuck}
                    </span>
                </div>
            </div>
        </BasePopup>
    );
}

export default FeatD20TablePopup;
