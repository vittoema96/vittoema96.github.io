import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import type { PerkId } from '@/features/character/feats/perks.ts';
import { perkRank } from '@/features/character/feats/utils.ts';
import './ModTooltipContent.css';

interface ModTooltipProps {
    /** Mod locale ID (e.g. "modCompensator") */
    modId: string;
    /** Raw effect strings from the mod data (e.g. ["qualityAdd:qualitySpecialAdds:weaponBayonet"]) */
    effects: string[];
    /** Complexity / rarity level (determines crafting materials) */
    complexity: number | '-';
    /** Skill ID used for the crafting roll (e.g. "repair", "science") */
    skill: string;
    /** Perk requirements as "perkId:rank" */
    perks: string[];
}

/**
 * Structured tooltip content for weapon/armor mods.
 * Shows: name, effects list, crafting requirements (complexity, skill, perks).
 * Perk names are highlighted in red when the character doesn't meet the requirement.
 */
export default function ModTooltipContent({
    modId,
    effects,
    complexity,
    skill,
    perks,
}: Readonly<ModTooltipProps>) {
    const { t } = useTranslation();
    const { character } = useCharacter();

    return (
        <div className="stack no-gap mod-tooltip">
            {/* ── Mod Name ── */}
            <strong className="mod-tooltip__name">{t(modId)}</strong>

            {/* ── Effects ── */}
            {effects.length > 0 && (
                <ul className="mod-tooltip__effects">
                    {effects.map(effect => (
                        <li key={effect}>{formatEffect(effect, t)}</li>
                    ))}
                </ul>
            )}

            {/* ── Crafting Requirements ── */}
            {(complexity !== '-' || skill || perks.length > 0) && (
                <div className="stack no-gap mod-tooltip__requirements">
                    {/* Complexity */}
                    {complexity !== '-' && (
                        <div className="row mod-tooltip__requirement">
                            <span>{t('complexity')}:</span>
                            <span>{complexity}</span>
                        </div>
                    )}

                    {/* Skill */}
                    {skill && (
                        <div className="row mod-tooltip__requirement">
                            <span>{t('skill')}:</span>
                            <span>{t(skill)}</span>
                        </div>
                    )}

                    {/* Perks */}
                    {perks.length > 0 && (
                        <div className="row mod-tooltip__requirement mod-tooltip__perks">
                            <span>{t('perks')}:</span>
                            {perks.map(perkEntry => {
                                const { name, rank, met } = parsePerkRequirement(
                                    perkEntry,
                                    character.perks,
                                    t,
                                );
                                return (
                                    <span
                                        key={perkEntry}
                                        style={met ? undefined : { color: 'var(--failure-color)' }}
                                    >
                                        {name} {rank}
                                    </span>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

// ── Helpers ──────────────────────────────────────────────────

/** Parse "perkGunNut:2" → { name: "Gun Nut", rank: 2, met: true/false } */
function parsePerkRequirement(
    perkEntry: string, // TODO use PerkWithRank
    characterPerks: PerkId[],
    t: (key: string) => string,
) {
    const [rawId, rawRank] = perkEntry.split(':');
    const perkId = rawId as PerkId;
    const rank = Number(rawRank) || 1;
    const name = t(perkId);
    // Character has rank N if the perk appears N times in the array
    const characterRank = perkRank(characterPerks, perkId);
    const met = characterRank >= rank;
    return { name, rank, met };
}

/** Format a single effect string for display */
function formatEffect(effectStr: string, t: (key: string) => string): string {
    const [effectType, ...valueParts] = effectStr.split(':');
    const value = valueParts.join(':');
    if (!effectType) {
        return effectStr;
    }

    const signed = (v: string) =>
        Number.parseInt(v).toLocaleString(undefined, { signDisplay: 'exceptZero' });

    if (
        effectType.startsWith('effect') ||
        effectType.startsWith('quality') ||
        effectType.startsWith('tag')
    ) {
        if (effectType === 'qualityAdd' && valueParts[0] === 'qualitySpecialAdds') {
            // The quality name already reads "Adds", e.g. "Adds Bayonet".
            return valueParts.map(val => t(val)).join(' ');
        }
        if (effectType.endsWith('Add')) {
            return `${t('adds')} ${valueParts.map(val => t(val)).join(' ')}`;
        } else if (effectType.endsWith('Remove')) {
            return `${t('removes')} ${valueParts.map(val => t(val)).join(' ')}`;
        }
    } else if (effectType.endsWith('Add')) {
        return `${signed(value)} ${t(effectType.replace('Add', ''))}`;
    } else if (effectType.endsWith('Set')) {
        return `${t(effectType.replace('Set', ''))}: ${value
            .split(',')
            .map(val => t(val))
            .join(', ')}`;
    }
    return effectStr;
}
