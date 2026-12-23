import React, { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import './FeatSelectionPopup.css';
import './TraitPerkItem.css';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import Button from '@/shared/ui/Button.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import EmptyState from '@/shared/ui/EmptyState.tsx';
import { SPECIAL, SpecialType } from '@/features/character/model/special.ts';
import { companionPerks, perks, traits } from '@/data/index.ts';
import {
    getPerkRankRequirements,
    getUnmetPerkFlags,
    meetsPerkRankRequirements,
    PERK_FLAG_REQUIREMENTS,
    type PerkFlagRequirement,
    type PerkId,
    type PerkRequirements,
} from '@/features/character/feats/perks.ts';
import type { TraitId } from '@/features/character/feats/traits.ts';
import { hasTrait, perkRank } from '@/features/character/feats/utils.ts';
import { getAvailableCompanions, getPerkBlacklist } from '@/features/character/feats/rules.ts';
import {
    hasPerkImplementation,
    hasTraitImplementation,
} from '@/features/character/feats/registry.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import { PerkArt } from './PerkArt.tsx';
import { SoundManager } from '@/services/SoundManager.ts';

type SortMode = 'none' | 'level' | SpecialType | 'total';

interface Requirements {
    level: number;
    strength: number;
    perception: number;
    endurance: number;
    charisma: number;
    intelligence: number;
    agility: number;
    luck: number;
    total: number;
    tier: string | undefined;
    flags: PerkFlagRequirement[];
}

/**
 * Helper component to render requirement badges
 */
function RequirementBadges({ reqs }: Readonly<{ reqs: Requirements }>) {
    const { t } = useTranslation();
    const badges: Array<{ key: Exclude<keyof Requirements, 'flags'>; label: string | undefined }> =
        [
            { key: 'level', label: 'Lv' },
            { key: 'strength', label: 'S' },
            { key: 'perception', label: 'P' },
            { key: 'endurance', label: 'E' },
            { key: 'charisma', label: 'C' },
            { key: 'intelligence', label: 'I' },
            { key: 'agility', label: 'A' },
            { key: 'luck', label: 'L' },
            { key: 'tier', label: undefined },
        ];

    return (
        <span className="feat-picker__reqs">
            {badges.map(({ key, label }) => {
                const value = reqs[key];
                if (!value) {
                    return null;
                }
                const content = label ? `${label} ${value}` : value;
                return (
                    <span key={key} className={`req-badge`}>
                        {content}
                    </span>
                );
            })}
            {reqs.flags.map(flag => (
                <span key={flag} className="req-badge">
                    {t(`perkRequirement_${flag}`)}
                </span>
            ))}
        </span>
    );
}

/** One perk or trait in a picker: name, requirements and lock, then art and description. */
function FeatPickerItem({
    id,
    implemented,
    description,
    locked = false,
    badges,
    onSelect,
}: Readonly<{
    id: string;
    implemented: boolean;
    description: string;
    locked?: boolean;
    badges?: React.ReactNode;
    onSelect: (() => void) | undefined;
}>) {
    const { t } = useTranslation();
    const partial = implemented && t(id + 'Partial') !== id + 'Partial';
    const nameClass = [
        'feat-picker__name',
        !implemented && 'trait-perk-item__name-label--disabled',
        partial && 'trait-perk-item__name-label--partial',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <ListRow
            className={locked ? 'feat-picker__item is-locked' : 'feat-picker__item'}
            onSelect={onSelect}
            title={<span className={nameClass}>{t(id)}</span>}
            badges={
                (badges || locked) && (
                    <>
                        {badges}
                        {locked && <i className="fas fa-lock" aria-hidden="true" />}
                    </>
                )
            }
        >
            {/* The whole row picks the feat; the header stays the keyboard target */}
            <div
                className={`feat-picker__description${onSelect ? ' u-cursor-pointer' : ''}`}
                onClick={onSelect}
            >
                <PerkArt id={id} size="small" />
                {description}
                {!implemented && (
                    <div className="trait-perk-item__disclaimer">
                        {t('unimplementedDisclaimer')}
                    </div>
                )}
                {partial && <div className="trait-perk-item__disclaimer">{t(id + 'Partial')}</div>}
            </div>
        </ListRow>
    );
}

/**
 * Popup for selecting a trait or perk
 * Displays a scrollable list of available options
 * Each item can be enhanced with additional info in the future
 */

/**
 * Without onSelect the popup only browses: it shows what is available, nothing can be picked.
 */
export function PerkSelectionPopup({
    prev,
    onSelect,
    onClose,
}: Readonly<{
    prev: PerkId | undefined;
    onSelect?: (id: PerkId) => void;
    onClose: () => void;
}>) {
    const { t } = useTranslation();
    const [showUnavailable, setShowUnavailable] = useState(false);
    const { character } = useCharacter();

    const [sortMode, setSortMode] = useState<SortMode>('none');
    const toggleSortMode = (mode: Exclude<SortMode, 'none'>) => {
        const turningOff = sortMode === mode;
        SoundManager.play(turningOff ? 'sortDown' : 'sortUp');
        setSortMode(turningOff ? 'none' : mode);
    };

    const handleSelect = (id: PerkId) => {
        if (!onSelect) {
            return;
        }
        onSelect(id);
        onClose();
    };

    // Calculate requirements for an item (memoized to prevent re-creation)
    const getRequirements = useCallback(
        (id: PerkId) => {
            const perkData = perks[id];

            const tier = perkRank(character.perks, perkData.ID) + 1 - (id === prev ? 1 : 0);
            const reqs = perkData.REQUISITES as PerkRequirements;
            const flags = PERK_FLAG_REQUIREMENTS.filter(flag => reqs[flag]);
            const required = getPerkRankRequirements(id, tier);
            const total = SPECIAL.reduce((sum, stat) => sum + required[stat], 0);
            const tierString = perkData.TIER > 1 ? `${tier}/${perkData.TIER}` : undefined;

            return { ...required, total, tier: tierString, rank: tier, flags };
        },
        [character, prev],
    );

    // Check if character meets requirements for a perk
    const meetsRequirements = useCallback(
        (id: PerkId) => {
            const activePerks = character.perks.filter(perk => perk !== prev);
            const tempCharacter = { ...character, perks: activePerks };
            const blacklist = getPerkBlacklist(tempCharacter);

            if (blacklist.includes(id)) {
                return false;
            }
            const { rank } = getRequirements(id);
            if (!meetsPerkRankRequirements(id, rank, character.level, character.special)) {
                return false;
            }
            // TODO Should we check for a companion rather than a perk that gives a companion?
            const hasCompanion =
                getAvailableCompanions(activePerks, character.traits, character.origin).length > 0;
            const unmetFlags = getUnmetPerkFlags(
                id,
                character.origin,
                hasCompanion,
                character.unlockedRarePerks,
            );
            return unmetFlags.length === 0;
        },
        [character, getRequirements, prev],
    );

    const ids = useMemo(() => {
        const allIds = Object.values(perks).map(p => p.ID);
        // Remove perks already taken (except prev or multitier ones)
        const filteredIds = allIds.filter(id => {
            return perkRank(character.perks, id) - (prev === id ? 1 : 0) < perks[id].TIER;
        });

        let resultIds = filteredIds;
        if (!showUnavailable) {
            resultIds = filteredIds.filter(id => meetsRequirements(id));
        }

        if (sortMode === 'none') {
            return sortByLocalizedLabel(resultIds, t);
        }
        return resultIds.sort((a, b) => {
            const reqsA = getRequirements(a);
            const reqsB = getRequirements(b);

            const valueA = reqsA[sortMode];
            const valueB = reqsB[sortMode];

            // Primary sort: by selected attribute (DESCENDING - highest first)
            if (valueA !== valueB) {
                return Number(valueB) - Number(valueA); // Descending
            }

            // Secondary sort: by sum of OTHER requirements (DESCENDING - lowest last)
            // Calculate sum of all requirements except the one we're sorting by
            const getSum = (reqs: ReturnType<typeof getRequirements>) => {
                let sum = 0;
                sum += reqs.level;
                sum += reqs.strength;
                sum += reqs.perception;
                sum += reqs.endurance;
                sum += reqs.charisma;
                sum += reqs.intelligence;
                sum += reqs.agility;
                sum += reqs.luck;
                return sum;
            };

            const otherSumA = getSum(reqsA);
            const otherSumB = getSum(reqsB);

            return otherSumB - otherSumA || t(a).localeCompare(t(b));
        });
    }, [character, getRequirements, meetsRequirements, prev, showUnavailable, sortMode, t]);

    const sortButtons: { mode: Exclude<SortMode, 'none'>; label: string; title: string }[] = [
        { mode: 'level', label: t('partyLevelShort'), title: t('sortByLevel') },
        // The S.P.E.C.I.A.L. letters stay as the acronym in every language
        ...SPECIAL.map((key, index) => ({ mode: key, label: 'SPECIAL'[index]!, title: t(key) })),
        { mode: 'total', label: 'Σ', title: t('sortByTotal') },
    ];

    return (
        <BasePopup title="selectPerk" size="wide" onClose={onClose}>
            <div className="feat-picker__tools">
                <div className="feat-picker__sort">
                    {sortButtons.map(({ mode, label, title }) => (
                        <Button
                            key={mode}
                            size="s"
                            active={sortMode === mode}
                            onClick={() => toggleSortMode(mode)}
                            title={title}
                            aria-pressed={sortMode === mode}
                        >
                            {label}
                        </Button>
                    ))}
                </div>
                <IconButton
                    size="s"
                    active={showUnavailable}
                    icon={`fas fa-eye${showUnavailable ? '' : '-slash'}`}
                    label={t('showUnavailable')}
                    aria-pressed={showUnavailable}
                    onClick={() => setShowUnavailable(!showUnavailable)}
                />
            </div>

            <div className="list">
                {ids.length === 0 ? (
                    <EmptyState>{t('noPerksAvailable')}</EmptyState>
                ) : (
                    ids.map(id => {
                        const canSelect = meetsRequirements(id);
                        return (
                            <FeatPickerItem
                                key={id}
                                id={id}
                                implemented={hasPerkImplementation(id)}
                                description={t(id + 'Description')}
                                locked={!canSelect}
                                badges={<RequirementBadges reqs={getRequirements(id)} />}
                                onSelect={
                                    onSelect && canSelect ? () => handleSelect(id) : undefined
                                }
                            />
                        );
                    })
                )}
            </div>
        </BasePopup>
    );
}

/**
 * Without onSelect the popup only browses: it shows what is available, nothing can be picked.
 */
export function TraitSelectionPopup({
    prev,
    onSelect,
    onClose,
}: Readonly<{
    prev: TraitId | undefined;
    onSelect?: (id: TraitId) => void;
    onClose: () => void;
}>) {
    const { t } = useTranslation();
    const { character } = useCharacter();

    const handleSelect = (id: TraitId) => {
        if (!onSelect) {
            return;
        }
        onSelect(id);
        onClose();
    };

    // Get all IDs if showing unavailable, otherwise use availableIds
    const ids = useMemo(() => {
        const allTraits = Object.values(traits);
        // Remove perks already taken (except prev or multitier ones)
        const ids = allTraits
            .filter(trait => {
                return (
                    !trait.FIXED &&
                    trait.ORIGINS.includes(character.origin.id) &&
                    (prev === trait.ID || trait.REPEATABLE || !hasTrait(character.traits, trait.ID))
                );
            })
            .map(trait => trait.ID);

        return sortByLocalizedLabel(ids, t);
    }, [character, prev, t]);

    return (
        <BasePopup title="selectTrait" size="wide" onClose={onClose}>
            <div className="list">
                {ids.length === 0 ? (
                    <EmptyState>{t('noTraitsAvailable')}</EmptyState>
                ) : (
                    ids.map(id => (
                        <FeatPickerItem
                            key={id}
                            id={id}
                            implemented={hasTraitImplementation(id)}
                            description={
                                t(id + 'Description') !== id + 'Description'
                                    ? t(id + 'Description')
                                    : t(id + 'Benefit') // TODO might want to add penalty too
                            }
                            onSelect={onSelect ? () => handleSelect(id) : undefined}
                        />
                    ))
                )}
            </div>
        </BasePopup>
    );
}

/** Companion perks: no requirements, each one once. Picks one for a free slot. */
export function CompanionPerkSelectionPopup({
    taken,
    onSelect,
    onClose,
}: Readonly<{
    taken: readonly string[];
    onSelect: (id: string) => void;
    onClose: () => void;
}>) {
    const { t } = useTranslation();
    const ids = useMemo(
        () =>
            sortByLocalizedLabel(
                Object.keys(companionPerks).filter(id => !taken.includes(id)),
                t,
            ),
        [taken, t],
    );

    return (
        <BasePopup title="selectPerk" size="wide" onClose={onClose}>
            <div className="list">
                {ids.length === 0 ? (
                    <EmptyState>{t('noPerksAvailable')}</EmptyState>
                ) : (
                    ids.map(id => (
                        <FeatPickerItem
                            key={id}
                            id={id}
                            // Companion perks have no rules in the app yet
                            implemented={false}
                            description={t(id + 'Description')}
                            onSelect={() => {
                                onSelect(id);
                                onClose();
                            }}
                        />
                    ))
                )}
            </div>
        </BasePopup>
    );
}
