import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';
import type { GroupState } from '@/app/party/useGroup.ts';
import { MAX_OVERSEER_AP } from '@/features/overseer/overseerStorage.ts';

type Props = {
    inParty: boolean;
    group: GroupState;
    overseerAP: number;
    onAdjustOverseerAP: (delta: number) => void;
    onClose: () => void;
};

/** Opened from the PA or GM box of the Overseer's header: the group AP and the Overseer's own. */
function OverseerApPopup({
    inParty,
    group,
    overseerAP,
    onAdjustOverseerAP,
    onClose,
}: Readonly<Props>) {
    const { t } = useTranslation();
    return (
        <BasePopup title="ap" onClose={onClose}>
            <div className="party-body">
                <div className="party-pa overseer-pool">
                    <span className="overseer-pool__label">{t('partyGroupAP')}</span>
                    {inParty ? (
                        <Stepper
                            large
                            label={t('partyGroupAP')}
                            value={group.playerAP}
                            min={0}
                            max={group.maxAP}
                            suffix={`/ ${group.maxAP}`}
                            onChange={(_next, delta) => group.adjust(delta)}
                        />
                    ) : (
                        <p className="party-hint">{t('overseerNoParty')}</p>
                    )}
                </div>
                <div className="party-pa overseer-pool">
                    <span className="overseer-pool__label">{t('overseerAP')}</span>
                    <Stepper
                        large
                        label={t('overseerAP')}
                        value={overseerAP}
                        min={0}
                        max={MAX_OVERSEER_AP}
                        onChange={(_next, delta) => onAdjustOverseerAP(delta)}
                    />
                </div>
            </div>
        </BasePopup>
    );
}

export default OverseerApPopup;
