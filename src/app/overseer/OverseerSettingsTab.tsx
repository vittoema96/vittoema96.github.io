import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@/shared/ui/Button.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import SubTabs from '@/shared/ui/SubTabs.tsx';
import { useSubTab } from '@/shared/hooks/useSubTab.ts';
import SystemSettings from '@/app/settings/SystemSettings.tsx';

const SUBTABS = ['party', 'system'] as const;

/**
 * Overseer → settings. Party: the code to share, leaving the party, back to the characters.
 * System: the same settings as the player app.
 */
function OverseerSettingsTab({
    code,
    onLeave,
    onExit,
}: Readonly<{ code: string | null; onLeave: () => void; onExit: () => void }>) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const [activeSubTab, selectSubTab] = useSubTab<(typeof SUBTABS)[number]>('party');

    const copyCode = () => {
        if (!code) {
            return;
        }
        void navigator.clipboard?.writeText(code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        });
    };

    return (
        <section className="tabContent">
            <SubTabs
                tabs={SUBTABS.map(id => ({ id, label: t(id) }))}
                active={activeSubTab}
                onSelect={selectSubTab}
            />
            {activeSubTab === 'system' && <SystemSettings />}
            {activeSubTab === 'party' && (
                <div className="party-body">
                    {code && (
                        <>
                            <section className="party-block">
                                <SectionHeader level="sub" title={t('partyCodeLabel')} />
                                <div className="party-code-row">
                                    <div className="party-code-box">
                                        <strong className="party-code">{code}</strong>
                                    </div>
                                    <Button onClick={copyCode}>
                                        {copied ? t('partyCopied') : t('partyCopy')}
                                    </Button>
                                </div>
                                <p className="party-hint">{t('partyShareHint')}</p>
                            </section>
                            <Button variant="danger" onClick={onLeave}>
                                {t('partyLeave')}
                            </Button>
                            <hr />
                        </>
                    )}
                    <Button variant="primary" onClick={onExit}>
                        {t('overseerExit')}
                    </Button>
                    <p className="party-hint">{t('overseerExitHint')}</p>
                </div>
            )}
        </section>
    );
}

export default OverseerSettingsTab;
