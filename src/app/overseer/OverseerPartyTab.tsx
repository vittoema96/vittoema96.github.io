import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GroupState, RosterMember } from '@/app/party/useGroup.ts';
import PartyStatusDot from '@/app/party/PartyStatusDot.tsx';
import PlayerSheetView, { formatSeen } from '@/app/overseer/PlayerSheetView.tsx';
import { calculateCharacter } from '@/features/character/calculations/characterCalculations.ts';
import type { Character } from '@/features/character/model/types.ts';
import type { DamageType, GenericBodyPart } from '@/features/item/types.ts';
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

    // Each sheet calculated once, then highest initiative first; players without a readable sheet
    // go last. Ties keep roster order.
    const rows = useMemo(
        () =>
            players
                .map(player => {
                    const sheet = sheets.get(player.memberId);
                    return { player, character: sheet ? calculateCharacter(sheet.save) : null };
                })
                .sort((a, b) => {
                    if (!a.character || !b.character) {
                        return (a.character ? 0 : 1) - (b.character ? 0 : 1);
                    }
                    return b.character.initiative - a.character.initiative;
                }),
        [players, sheets],
    );

    if (!inParty) {
        return <JoinPanel onCreate={props.onCreate} onJoin={props.onJoin} />;
    }

    if (openId && sheets.has(openId)) {
        return (
            <section className="tabContent overseer-sheet-host">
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
                    {rows.map(({ player, character }) => (
                        <PlayerRow
                            key={player.memberId}
                            player={player}
                            character={character}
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
 * One player, as a card that fits a 360px screen: name and HP, the HP bar, origin, level and
 * online state, then rads, Luck and initiative, then Defense with the damage resistances by
 * location. Opens the read-only sheet.
 */
function PlayerRow({
    player,
    character,
    unreadable,
    onOpen,
}: Readonly<{
    player: RosterMember;
    character: Character | null;
    unreadable: boolean;
    onOpen: () => void;
}>) {
    const { t } = useTranslation();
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
    // Online shows as the dot; offline adds a line with the last access
    const detail = character
        ? [`${origin} · ${level}`, player.online ? null : status]
        : [`${status} · ${t(unreadable ? 'overseerSheetUnreadable' : 'overseerNoSheet')}`];

    return (
        <button
            type="button"
            className={`overseer-roster__player${hpLevel}`}
            disabled={!character}
            onClick={onOpen}
        >
            <span className="overseer-roster__top">
                <span className="overseer-roster__name" title={name}>
                    <PartyStatusDot online={player.online} />
                    <span className="overseer-roster__name-text">{name}</span>
                </span>
                {character && (
                    <span className="overseer-roster__hp">
                        <span className="overseer-roster__label">{t('hp')}</span>
                        {character.currentHp}/{character.effectiveMaxHp}
                    </span>
                )}
            </span>
            {character && (
                <span className="overseer-roster__bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, hpRatio * 100)}%` }} />
                </span>
            )}
            {detail.map(
                line =>
                    line && (
                        <span key={line} className="overseer-roster__meta">
                            {line}
                        </span>
                    ),
            )}
            {character && (
                <>
                    <span className="overseer-roster__stats">
                        <Stat label={t('radiation')} value={character.rads} />
                        <Stat
                            label={t('overseerColLuck')}
                            value={`${character.currentLuck}/${character.maxLuck}`}
                        />
                        <Stat label={t('overseerColInitiative')} value={character.initiative} />
                    </span>
                    <DefenseBlock character={character} />
                </>
            )}
        </button>
    );
}

function Stat({ label, value }: Readonly<{ label: string; value: React.ReactNode }>) {
    return (
        <span className="overseer-roster__stat">
            <span className="overseer-roster__label">{label}</span>
            {value}
        </span>
    );
}

/** Hit-location order of the d20 table; parts not listed (robots) keep their origin's order. */
const HIT_LOCATION_ORDER: readonly GenericBodyPart[] = [
    'head',
    'torso',
    'leftArm',
    'rightArm',
    'leftLeg',
    'rightLeg',
];
const DAMAGE_TYPES: readonly DamageType[] = ['physical', 'energy', 'radiation'];
const DAMAGE_TYPE_ICONS: Record<DamageType, string> = {
    physical: 'fa-shield-halved',
    energy: 'fa-bolt',
    radiation: 'fa-radiation',
};

/**
 * What an attack has to beat: Defense (the difficulty to hit) on the left, then a table of damage
 * resistances, one column per body part in hit-location order and one row per damage type, with
 * the sheet's icons.
 */
function DefenseBlock({ character }: Readonly<{ character: Character }>) {
    const { t } = useTranslation();
    const rank = (part: GenericBodyPart) => {
        const index = HIT_LOCATION_ORDER.indexOf(part);
        return index === -1 ? HIT_LOCATION_ORDER.length : index;
    };
    const parts = [...character.origin.bodyParts].sort((a, b) => rank(a) - rank(b));
    const label = (part: GenericBodyPart) =>
        HIT_LOCATION_ORDER.includes(part) ? t(`${part}Short`) : t(part);

    return (
        <span
            className="overseer-defense"
            style={{ '--parts': parts.length } as React.CSSProperties}
        >
            <span className="overseer-defense__def">
                <span className="overseer-roster__label">{t('defense')}</span>
                <span className="overseer-defense__def-value">{character.defense}</span>
            </span>
            <span aria-hidden="true" />
            {parts.map(part => (
                <span key={part} className="overseer-defense__part" title={t(part)}>
                    {label(part)}
                </span>
            ))}
            {DAMAGE_TYPES.map(type => (
                <React.Fragment key={type}>
                    <i
                        className={`fas ${DAMAGE_TYPE_ICONS[type]} overseer-defense__type`}
                        title={t(type)}
                        aria-label={t(type)}
                    />
                    {parts.map(part => {
                        const value = character.locationsDR[part][type];
                        return (
                            <span
                                key={part}
                                className={`overseer-defense__value${value === 0 ? ' is-zero' : ''}`}
                                title={`${t(part)} · ${t(type)}`}
                            >
                                {value === Infinity ? '∞' : value}
                            </span>
                        );
                    })}
                </React.Fragment>
            ))}
        </span>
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
