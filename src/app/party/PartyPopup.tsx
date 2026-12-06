import { useTranslation } from 'react-i18next';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';
import { useParty } from '@/app/party/PartyProvider.tsx';

/** Header popup: only edits the group AP. Groups are managed in Settings → Party. */
function PartyPopup({ onClose }: Readonly<{ onClose: () => void }>) {
    const { t } = useTranslation();
    const party = useParty();

    return (
        <BasePopup title="partyGroupAP" onClose={onClose}>
            <div className="party-body">
                {!party.inParty && <p className="text-warning">{t('partyNeedGroup')}</p>}
                {party.inParty && (
                    <p className="party-hint">
                        {t(
                            party.groupStatus === 'synced'
                                ? 'partySyncSynced'
                                : party.groupStatus === 'pending'
                                  ? 'partySyncPending'
                                  : 'partySyncOffline',
                        )}
                    </p>
                )}

                <div className="party-pa">
                    <Stepper
                        large
                        label={t('partyGroupAP')}
                        value={party.pool.groupAP}
                        min={0}
                        max={party.maxGroupAP}
                        suffix={`/ ${party.maxGroupAP}`}
                        onChange={(_next, delta) => party.adjust('groupAP', delta)}
                    />
                </div>
            </div>
        </BasePopup>
    );
}

export default PartyPopup;
