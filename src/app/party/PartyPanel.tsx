import { useTranslation } from 'react-i18next';
import { useParty } from '@/app/party/PartyProvider.tsx';
import { type RosterMember } from '@/app/party/useGroup.ts';
import PartyStatusDot from '@/app/party/PartyStatusDot.tsx';
import Button from '@/shared/ui/Button.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import { memberStatus, PartyCodeBlock, PartyJoinForm } from '@/app/party/PartyBlocks.tsx';
import { OVERSEER_ORIGIN } from '@/features/party/partyPool.ts';

/** Settings → Party: create or join a group, or manage the one the active character is in. */
function PartyPanel() {
    const { t } = useTranslation();
    const party = useParty();

    if (!party.inParty || !party.code) {
        return (
            <div className="party-body">
                <PartyJoinForm
                    hint={t('partyNotJoined')}
                    inputId="party-code-input"
                    onCreate={party.create}
                    onJoin={party.join}
                />
            </div>
        );
    }

    return (
        <div className="party-body">
            <PartyCodeBlock code={party.code} />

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
    const status = memberStatus(member, t);

    return (
        <ListRow
            selected={member.self}
            lead={<PartyStatusDot online={member.online} />}
            title={member.self ? `${name} (${t('you').toLowerCase()})` : name}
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
