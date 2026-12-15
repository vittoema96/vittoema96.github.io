import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import Button from '@/shared/ui/Button.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import type { RosterMember } from '@/app/party/useGroup.ts';

/** "dd/mm hh:mm" in the user's locale. */
export const formatSeen = (ms: number) =>
    new Date(ms).toLocaleString(undefined, {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });

/** Online, last seen at a time, or offline. */
export function memberStatus(member: Pick<RosterMember, 'online' | 'lastSeen'>, t: TFunction) {
    if (member.online) {
        return t('partyOnline');
    }
    return member.lastSeen
        ? t('partyLastSeen', { date: formatSeen(member.lastSeen) })
        : t('partyOffline');
}

/** Not in a party: create one, or join one by its code. */
export function PartyJoinForm({
    hint,
    inputId,
    onCreate,
    onJoin,
    invalidMessage,
}: Readonly<{
    hint: string;
    inputId: string;
    onCreate: () => void;
    /** False when the code is not valid. */
    onJoin: (code: string) => boolean;
    /** Shown when the code typed is not valid; nothing is shown without it. */
    invalidMessage?: string;
}>) {
    const { t } = useTranslation();
    const [draft, setDraft] = useState('');
    const [invalid, setInvalid] = useState(false);
    return (
        <>
            <p className="party-hint">{hint}</p>
            <Button variant="primary" onClick={onCreate}>
                {t('partyCreate')}
            </Button>
            <hr />
            <div className="row party-code-row">
                <label htmlFor={inputId}>{t('partyCodeLabel')}:</label>
                <input
                    id={inputId}
                    type="text"
                    value={draft}
                    maxLength={20}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    onChange={e => {
                        setDraft(e.target.value);
                        setInvalid(false);
                    }}
                />
                <Button onClick={() => setInvalid(!onJoin(draft))}>{t('partyJoin')}</Button>
            </div>
            {invalid && invalidMessage && <p className="text-warning">{invalidMessage}</p>}
        </>
    );
}

/** The party code to share, with a copy button. */
export function PartyCodeBlock({ code }: Readonly<{ code: string }>) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const copyCode = () => {
        void navigator.clipboard?.writeText(code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        });
    };
    return (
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
    );
}
