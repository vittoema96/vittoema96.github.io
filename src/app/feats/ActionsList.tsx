import { useTranslation } from 'react-i18next';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { ACTIONS, ACTION_CATEGORIES } from '@/features/character/model/actions.ts';
import TraitPerkItem from '@/app/feats/TraitPerkItem.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';

function ActionsList() {
    const { t } = useTranslation();
    const { showD20Popup } = usePopup();

    return (
        <div className="stack">
            <div className="description-box text-pre-line">{t('actionsIntro')}</div>
            {ACTION_CATEGORIES.map(category => (
                <section key={category} aria-labelledby={`${category}-actions-heading`}>
                    <SectionHeader
                        level="sub"
                        id={`${category}-actions-heading`}
                        title={t(`${category}Actions`)}
                    />
                    <div className="list">
                        {ACTIONS.filter(action => action.category === category).map(action => (
                            <TraitPerkItem
                                key={action.id}
                                id={action.id}
                                {...(action.rollSkill
                                    ? {
                                          actionButton: {
                                              label: 'roll',
                                              onClick: () =>
                                                  showD20Popup({ skillId: action.rollSkill! }),
                                          },
                                      }
                                    : {})}
                            />
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}

export default ActionsList;
