import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import { getManualActions } from '@/features/character/feats/rules.ts';
import type { FeatManualAction } from '@/features/character/feats/types.ts';
import { useGroupAp } from '@/app/party/groupAp.tsx';
import FeatApPopup, { type FeatApPopupProps } from '@/app/character/FeatApPopup.tsx';
import FeatD20TablePopup, {
    type FeatD20TablePopupProps,
} from '@/app/character/FeatD20TablePopup.tsx';

export function useFeatManualActions() {
    const { t } = useTranslation();
    const { character, updateCharacter, readOnly } = useCharacter();
    const { open, showAlert, showConfirm, showNd6Popup, showD20Popup } = usePopup();
    const groupAp = useGroupAp();
    const actions = getManualActions(character);

    const changeLuck = (delta: number) => {
        updateCharacter(prev => {
            const current = calculateCharacter(prev);
            if (current.currentLuck + delta < 0) {
                showAlert(t('notEnoughLuckAlert'));
                return {};
            }
            return { currentLuck: Math.min(current.currentLuck + delta, current.maxLuck) };
        });
    };

    const heal = (hp: number) => {
        updateCharacter(prev => {
            const current = calculateCharacter(prev);
            return { currentHp: Math.min(current.currentHp + hp, current.effectiveMaxHp) };
        });
    };

    const activate = (action: FeatManualAction) => {
        const requiredLuck =
            action.type === 'confirm'
                ? action.luckCost
                : action.type === 'skillRoll'
                  ? action.requiredLuck
                  : action.type === 'd20Table'
                    ? action.luckCost
                    : 0;
        if (character.currentLuck < requiredLuck) {
            showAlert(t('notEnoughLuckAlert'));
            return;
        }
        switch (action.type) {
            case 'confirm':
                showConfirm(t(action.message), () => changeLuck(-action.luckCost));
                break;
            case 'combatDice':
                showNd6Popup({
                    diceCount: action.diceCount,
                    title: t(action.label),
                    description: t(action.description),
                    resultDisplay: 'effects',
                    onResult: result => {
                        if (result.totalEffects > 0) {
                            if (action.luckOnEffect) {
                                changeLuck(action.luckOnEffect);
                            }
                            if (action.apOnEffect) {
                                groupAp.gain(action.apOnEffect);
                            }
                        }
                    },
                });
                break;
            case 'spendAp':
                open<FeatApPopupProps>(FeatApPopup, {
                    title: action.label,
                    options: action.options,
                    onConfirm: ap => groupAp.spend(ap),
                });
                break;
            case 'd20Table':
                open<FeatD20TablePopupProps>(FeatD20TablePopup, {
                    title: action.label,
                    luckCost: action.luckCost,
                    maxApDice: action.maxApDice,
                    results: action.results,
                });
                break;
            case 'gainAp':
                showConfirm(t(action.message, { ap: action.ap, hp: action.hp ?? 0 }), () => {
                    groupAp.gain(action.ap);
                    if (action.hp) {
                        heal(action.hp);
                    }
                });
                break;
            case 'skillRoll':
                showD20Popup({
                    skillId: action.skillId,
                    usingItem: action.usingItem,
                    roller: action.roller,
                });
                break;
        }
    };

    return (id: string) => {
        // No manual actions on a sheet the Overseer reads
        const action = readOnly ? undefined : actions.get(id);
        return action ? { label: action.label, onClick: () => activate(action) } : undefined;
    };
}
