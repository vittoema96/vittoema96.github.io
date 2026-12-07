import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParty } from '@/app/party/PartyProvider.tsx';
import { type RosterMember } from '@/app/party/useGroup.ts';
import PartyStatusDot from '@/app/party/PartyStatusDot.tsx';
import Button from '@/shared/ui/Button.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import { OVERSEER_ORIGIN } from '@/features/party/partyPool.ts';

/** Settings → Party: create or join a group, or manage the one the active character is in. */
function PartyPanel() {
    const { t } = useTranslation();
    const party = useParty();
    const [draft, setDraft] = useState('');
    const [copied, setCopied] = useState(false);

    const copyCode = () => {
        if (!party.code) {
            return;
        }
        void navigator.clipboard?.writeText(party.code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        });
    };

    if (!party.inParty) {
        return (
            <div className="party-body">
                <p className="party-hint">{t('partyNotJoined')}</p>
                <Button variant="primary" onClick={party.create}>
                    {t('partyCreate')}
                </Button>

                <hr />

                <div className="row party-code-row">
                    <label htmlFor="party-code-input">{t('partyCodeLabel')}:</label>
                    <input
                        id="party-code-input"
                        type="text"
                        value={draft}
                        maxLength={20}
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        onChange={e => setDraft(e.target.value)}
                    />
                    <Button onClick={() => party.join(draft)}>{t('partyJoin')}</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="party-body">
            <section className="party-block">
                <SectionHeader level="sub" title={t('partyCodeLabel')} />
                <div className="party-code-row">
                    <div className="party-code-box">
                        <strong className="party-code">{party.code}</strong>
                    </div>
                    <Button onClick={copyCode}>{copied ? t('partyCopied') : t('partyCopy')}</Button>
                </div>
                <p className="party-hint">{t('partyShareHint')}</p>
            </section>

            <hr />

            <section className="party-block">
                <SectionHeader
                    level="sub"
                    title={t('partyPlayers', { count: party.members.length })}
                />
                {party.members.length <= 1 && <p className="party-hint">{t('partyWaiting')}</p>}
                <div className="list">
                    {party.members.map(member => (
                        <PartyMemberRow key={member.memberId} member={member} />
                    ))}
                </div>
            </section>

            <hr />

            <Button variant="danger" onClick={party.leave}>
                {t('partyLeave')}
            </Button>
        </div>
    );
}

/** One party member: status dot, name, origin and level, then online state or last seen. */
function PartyMemberRow({ member }: Readonly<{ member: RosterMember }>) {
    const { t } = useTranslation();
    const name = member.name || t('partyUnnamed');
    const origin = member.origin ? t(member.origin) : t('partyNoOrigin');
    const level = member.level > 0 ? `${t('partyLevelShort')}. ${member.level}` : t('partyNoLevel');
    const status = member.online
        ? t('partyOnline')
        : member.lastSeen
          ? t('partyLastSeen', {
                date: new Date(member.lastSeen).toLocaleString(undefined, {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                }),
            })
          : t('partyOffline');

    return (
        <ListRow
            selected={member.self}
            lead={<PartyStatusDot online={member.online} />}
            title={member.self ? `${name} (${t('partyYou')})` : name}
            subtitle={
                // The Overseer has no origin or level: its name says what it is
                member.origin === OVERSEER_ORIGIN ? (
                    status
                ) : (
                    <>
                        {origin} · {level}
                        <br />
                        {status}
                    </>
                )
            }
        />
    );
}

export default PartyPanel;
