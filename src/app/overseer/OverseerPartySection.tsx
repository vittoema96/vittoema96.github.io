import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@/shared/ui/Button.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';

/**
 * The party part of Settings in the Overseer console: the code to share and leaving the party.
 * Switching back to a character is done from the character list in Settings.
 */
function OverseerPartySection({
    code,
    onLeave,
}: Readonly<{ code: string | null; onLeave: () => void }>) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);

    const copyCode = () => {
        if (!code) {
            return;
        }
        void navigator.clipboard?.writeText(code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        });
    };

    if (!code) {
        return <p className="party-hint">{t('overseerNoParty')}</p>;
    }

    return (
        <div className="party-body">
            <section className="party-block">
                <SectionHeader level="sub" title={t('partyCodeLabel')} />
                <div className="party-code-row">
                    <div className="party-code-box">
                        <strong className="party-code">{code}</strong>
                    </div>
                    <Button onClick={copyCode}>{copied ? t('partyCopied') : t('partyCopy')}</Button>
                </div>
                <p className="party-hint">{t('partyShareHint')}</p>
            </section>
            <Button variant="danger" onClick={onLeave}>
                {t('partyLeave')}
            </Button>
        </div>
    );
}

export default OverseerPartySection;
