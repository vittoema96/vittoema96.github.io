import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import TabButton, { type OverseerTabType } from '@/app/shell/TabButton.tsx';
import OverseerMapTab from '@/app/overseer/OverseerMapTab.tsx';
import OverseerPartyTab from '@/app/overseer/OverseerPartyTab.tsx';
import OverseerPartySection from '@/app/overseer/OverseerPartySection.tsx';
import SettingsTab from '@/app/settings/SettingsTab.tsx';
import WipTab from '@/app/overseer/WipTab.tsx';
import CombatTab from '@/app/overseer/combat/CombatTab.tsx';
import OverseerApPopup from '@/app/overseer/OverseerApPopup.tsx';
import { useOpenGm, useOverseerStore } from '@/app/overseer/useOverseerStore.ts';
import { useSheets } from '@/app/overseer/useSheets.ts';
import { useGroup } from '@/app/party/useGroup.ts';
import { dequeueLeave } from '@/features/party/groupLeaves.ts';
import { generatePartyCode, OVERSEER_ORIGIN, parsePartyCode } from '@/features/party/partyPool.ts';
import { FitText } from '@/shared/ui/FitText.tsx';
import { PopupOutlet } from '@/app/shell/PopupContext.tsx';

const TABS: OverseerTabType[] = ['party', 'combat', 'loot', 'map', 'settings'];

/**
 * The Overseer (GM) console: the app for an open GM slot, shown instead of the character. The
 * Overseer joins the party as a member of its own (origin `overseer`, no sheet), so it can change
 * the group AP and read every player's published sheet. Settings is the shared one, with the
 * character list to switch back.
 */
function OverseerApp() {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState<OverseerTabType>('party');
    const profile = useOpenGm();
    const setPartyCode = useOverseerStore(state => state.setPartyCode);
    const saveGroupLocal = useOverseerStore(state => state.saveGroupLocal);
    const adjustOverseerAP = useOverseerStore(state => state.adjustOverseerAP);
    const code = profile.partyCode;

    const self = useMemo(
        () => ({
            memberId: profile.memberId,
            name: t('overseer'),
            origin: OVERSEER_ORIGIN,
            level: 0,
            apMaxBonus: 0,
        }),
        [profile.memberId, t],
    );
    const group = useGroup({
        code,
        self,
        local: profile.groupPA,
        saveLocal: saveGroupLocal,
    });
    const partySheets = useSheets(code);
    const players = useMemo(
        () => group.members.filter(member => !member.self && member.origin !== OVERSEER_ORIGIN),
        [group.members],
    );

    const join = useCallback(
        (next: string) => {
            dequeueLeave(next, profile.memberId); // rejoining cancels an unsent leave
            setPartyCode(next);
        },
        [profile.memberId, setPartyCode],
    );
    // Rendered here, not through the popup stack, so it shows the group AP as it changes
    const [isApOpen, setIsApOpen] = useState(false);

    const leave = () => {
        group.leave();
        setPartyCode(null);
    };

    return (
        <>
            <header className="app-header">
                <button
                    type="button"
                    className="app-header__party"
                    title={t('partyGroupAP')}
                    onClick={() => setIsApOpen(true)}
                >
                    <span className="app-header__label">{t('ap')}</span>
                    <span className="app-header__value">{code ? group.playerAP : '—'}</span>
                </button>
                <div className="app-header__title">
                    <FitText maxSize={35}>{t('overseer')}</FitText>
                </div>
                <button
                    type="button"
                    className="app-header__party app-header__party--end"
                    title={t('overseerAP')}
                    onClick={() => setIsApOpen(true)}
                >
                    <span className="app-header__label">{t('overseerAPShort')}</span>
                    <span className="app-header__value">{profile.overseerAP}</span>
                </button>
            </header>
            <hr />
            <nav>
                {TABS.map(tabType => (
                    <TabButton
                        key={tabType}
                        tabType={tabType}
                        active={activeTab === tabType}
                        onClick={() => setActiveTab(tabType)}
                    />
                ))}
            </nav>
            <main className={activeTab === 'map' ? 'map-panel' : undefined}>
                {activeTab === 'party' && (
                    <OverseerPartyTab
                        inParty={code !== null}
                        players={players}
                        partySheets={partySheets}
                        onCreate={() => join(generatePartyCode())}
                        onJoin={raw => {
                            const next = parsePartyCode(raw);
                            if (!next) {
                                return false;
                            }
                            join(next);
                            return true;
                        }}
                    />
                )}
                {activeTab === 'combat' && <CombatTab />}
                {activeTab === 'loot' && <WipTab />}
                {activeTab === 'map' && (
                    <OverseerMapTab code={code} players={players} partySheets={partySheets} />
                )}
                {activeTab === 'settings' && (
                    <SettingsTab
                        overseerParty={<OverseerPartySection code={code} onLeave={leave} />}
                    />
                )}
            </main>
            {isApOpen && (
                <OverseerApPopup
                    inParty={code !== null}
                    group={group}
                    overseerAP={profile.overseerAP}
                    onAdjustOverseerAP={adjustOverseerAP}
                    onClose={() => setIsApOpen(false)}
                />
            )}
            <PopupOutlet />
        </>
    );
}

export default OverseerApp;
