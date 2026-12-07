import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GroupState, RosterMember } from '@/app/party/useGroup.ts';
import PartyStatusDot from '@/app/party/PartyStatusDot.tsx';
import PlayerSheetView, { formatSeen } from '@/app/overseer/PlayerSheetView.tsx';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import type { SheetSnapshot } from '@/features/party/sheetSnapshot.ts';
import type { PartySheets } from '@/app/overseer/useSheets.ts';
import { MAX_OVERSEER_AP } from '@/features/overseer/overseerStorage.ts';
import Button from '@/shared/ui/Button.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';

type Props = {
    inParty: boolean;
    group: GroupState;
    players: RosterMember[];
    partySheets: PartySheets;
    overseerAP: number;
    onAdjustOverseerAP: (delta: number) => void;
    onCreate: () => void;
    onJoin: (code: string) => boolean;
};

/** Overseer → PARTY: the two AP pools and the players; a player opens their read-only sheet. */
function OverseerPartyTab(props: Readonly<Props>) {
    const { t } = useTranslation();
    const { inParty, group, players, partySheets } = props;
    const { sheets, unreadable } = partySheets;
    const [openId, setOpenId] = useState<string | null>(null);

    if (!inParty) {
        return <JoinPanel onCreate={props.onCreate} onJoin={props.onJoin} />;
    }

    if (openId && sheets.has(openId)) {
        return (
            <section className="tabContent">
                <PlayerSheetView
                    players={players}
                    sheets={sheets}
                    memberId={openId}
                    onSelect={setOpenId}
                    onBack={() => setOpenId(null)}
                />
            </section>
        );
    }

    return (
        <section className="tabContent party-body">
            <div className="overseer-pools">
                <div className="party-pa overseer-pool">
                    <span className="overseer-pool__label">{t('partyGroupAP')}</span>
                    <Stepper
                        large
                        label={t('partyGroupAP')}
                        value={group.playerAP}
                        min={0}
                        max={group.maxAP}
                        suffix={`/ ${group.maxAP}`}
                        onChange={(_next, delta) => group.adjust(delta)}
                    />
                </div>
                <div className="party-pa overseer-pool">
                    <span className="overseer-pool__label">{t('overseerAP')}</span>
                    <Stepper
                        large
                        label={t('overseerAP')}
                        value={props.overseerAP}
                        min={0}
                        max={MAX_OVERSEER_AP}
                        onChange={(_next, delta) => props.onAdjustOverseerAP(delta)}
                    />
                </div>
            </div>

            <SectionHeader level="sub" title={t('partyPlayers', { count: players.length })} />
            {players.length === 0 && <p className="party-hint">{t('partyWaiting')}</p>}
            {players.length > 0 && (
                <div className="overseer-roster">
                    <div className="overseer-roster__row overseer-roster__head" aria-hidden="true">
                        <span>{t('name')}</span>
                        <span>{t('hp')}</span>
                        <span>{t('radiation')}</span>
                        <span>{t('overseerColLuck')}</span>
                        <span>{t('overseerColInitiative')}</span>
                    </div>
                    {players.map(player => (
                        <PlayerRow
                            key={player.memberId}
                            player={player}
                            sheet={sheets.get(player.memberId)}
                            unreadable={unreadable.has(player.memberId)}
                            onOpen={() => setOpenId(player.memberId)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}

/**
 * One player: status, name, HP (with a bar), rads, Luck and initiative from their sheet, then
 * origin, level and online state. Opens the read-only sheet.
 */
function PlayerRow({
    player,
    sheet,
    unreadable,
    onOpen,
}: Readonly<{
    player: RosterMember;
    sheet: SheetSnapshot | undefined;
    unreadable: boolean;
    onOpen: () => void;
}>) {
    const { t } = useTranslation();
    const character = useMemo(() => (sheet ? calculateCharacter(sheet.save) : null), [sheet]);
    const origin = player.origin ? t(player.origin) : t('partyNoOrigin');
    const level = `${t('partyLevelShort')}. ${player.level}`;
    const status = player.online
        ? t('partyOnline')
        : player.lastSeen
          ? t('partyLastSeen', { date: formatSeen(player.lastSeen) })
          : t('partyOffline');
    const name = player.name || t('partyUnnamed');
    const hpRatio = character ? character.currentHp / Math.max(1, character.effectiveMaxHp) : 0;
    // Below half: warning color; below a quarter: failure color (border, HP and bar)
    const hpLevel = !character
        ? ''
        : hpRatio < 0.25
          ? ' is-critical'
          : hpRatio < 0.5
            ? ' is-hurt'
            : '';

    return (
        <button
            type="button"
            className={`overseer-roster__player${hpLevel}`}
            disabled={!character}
            onClick={onOpen}
        >
            <span className="overseer-roster__row">
                <span className="overseer-roster__name" title={name}>
                    <PartyStatusDot online={player.online} />
                    <span className="overseer-roster__name-text">{name}</span>
                </span>
                <span className="overseer-roster__hp">
                    {character ? `${character.currentHp}/${character.effectiveMaxHp}` : '—'}
                </span>
                <span>{character ? character.rads : '—'}</span>
                <span>{character ? `${character.currentLuck}/${character.maxLuck}` : '—'}</span>
                <span>{character ? character.initiative : '—'}</span>
            </span>
            {character && (
                <span className="overseer-roster__bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, hpRatio * 100)}%` }} />
                </span>
            )}
            <span className="overseer-roster__sub">
                {character
                    ? `${origin} · ${level} · ${status}`
                    : `${status} · ${t(unreadable ? 'overseerSheetUnreadable' : 'overseerNoSheet')}`}
            </span>
        </button>
    );
}

/** Not in a party yet: create one (the Overseer becomes its owner) or enter a code. */
function JoinPanel({
    onCreate,
    onJoin,
}: Readonly<{ onCreate: () => void; onJoin: (code: string) => boolean }>) {
    const { t } = useTranslation();
    const [draft, setDraft] = useState('');
    const [invalid, setInvalid] = useState(false);
    return (
        <section className="tabContent party-body">
            <p className="party-hint">{t('overseerNotJoined')}</p>
            <Button variant="primary" onClick={onCreate}>
                {t('partyCreate')}
            </Button>
            <hr />
            <div className="row party-code-row">
                <label htmlFor="overseer-code-input">{t('partyCodeLabel')}:</label>
                <input
                    id="overseer-code-input"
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
            {invalid && <p className="text-warning">{t('overseerInvalidCode')}</p>}
        </section>
    );
}

export default OverseerPartyTab;
