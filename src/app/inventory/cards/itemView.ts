import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
    Character,
    CharacterItem,
    CustomItem,
    RollerType,
} from '@/features/character/model/types.ts';
import type { AidItem, BaseItem } from '@/features/item/types.ts';
import type { ApparelItem } from '@/features/item/schemas/apparel.schemas.ts';
import type { PerkId } from '@/features/character/feats/perks.ts';
import { getCharacterItemData } from '@/features/character/calculations/equipment.ts';
import { getRareBookPerk } from '@/features/character/save/inventoryOps.ts';
import { getCanonicalDisplayName } from '@/features/item/display.ts';
import { isApparelStatOperation } from '@/features/item/effects.ts';
import { isType } from '@/features/item/utils.ts';
import { weapon } from '@/data/index.ts';
import { getWeaponStats, WeaponStats } from '@/app/dice/useWeaponStats.ts';
import { useCharacter } from '@/app/character/CharacterContext.tsx';

/** A tag under the card stats (weapon effects and qualities, apparel effects). */
export interface ItemTag {
    key: string;
    text: string;
    tooltipId: string;
    /** Tooltip already resolved (with this item's values); without it the tooltip is t(tooltipId) */
    tooltipText?: string;
    isEmpty?: boolean;
    color?: string;
}

/** A paragraph of a text-only card body; the first one usually has no label. */
export interface TextSection {
    label?: string;
    text: string;
}

interface CommonView {
    name: string;
    cost: number | '-';
    weight: number | '-';
    rarity: number | '-';
    /** Text of the description overlay. */
    description: string;
    isModdable: boolean;
    tags: ItemTag[];
}

/**
 * What an item card shows, resolved once: the item data (mods and perk effects applied),
 * the header values and the per-kind details. Built by `buildItemView`, read by `ItemCard`.
 */
export type ItemView = CommonView &
    (
        | { kind: 'weapon'; item: CharacterItem; data: WeaponStats['itemData']; stats: WeaponStats }
        | { kind: 'apparel'; item: CharacterItem; data: ApparelItem }
        | { kind: 'aid'; item: CharacterItem; data: AidItem }
        | {
              kind: 'other';
              item: CharacterItem;
              data: BaseItem;
              sections: TextSection[];
              /** Rare books: the perk reading them unlocks, and whether it already is. */
              rareBook: { perk: PerkId; unlocked: boolean } | undefined;
          }
        | { kind: 'custom'; item: CustomItem; sections: TextSection[] }
    );

export type ItemKind = ItemView['kind'];

const formatDescription = (description: string) => description.replaceAll(String.raw`\n`, '\n');

function effectTag(effect: string, t: TFunction): ItemTag {
    const [effectType = '', effectOpt] = effect.split(':');
    const option = effectOpt ? t(effectOpt) : '';
    return {
        key: effect,
        text: option ? `${t(effectType)} ${option}` : t(effectType),
        tooltipId: `${effectType}Description`,
    };
}

/**
 * The carry weight a backpack adds for this character: the value in the tag, the formula and
 * the wearer's STR in the tooltip. Weights are `[[wt:N]]` tokens, shown in the chosen unit.
 */
function carryWeightTag(data: ApparelItem, strength: number, t: TFunction): ItemTag {
    const perStrength = data.CARRY_WEIGHT_STRENGTH_BONUS ?? 0;
    const weight = `[[wt:${perStrength * strength}]]`;
    return {
        key: 'effectSpecialMaxWeight',
        text: t('effectSpecialMaxWeightTag', { weight }),
        tooltipId: 'effectSpecialMaxWeightDescription',
        tooltipText: t('effectSpecialMaxWeightFormula', {
            perStrength: `[[wt:${perStrength}]]`,
            strength,
            weight,
        }),
    };
}

function qualityTag(quality: string, t: TFunction): ItemTag {
    const [qualityType = '', qualityOpt] = quality.split(':');
    return {
        key: quality,
        text: qualityOpt ? `${t(qualityType)} ${t(qualityOpt)}` : t(qualityType),
        tooltipId: `${qualityType}Description`,
        isEmpty: true,
    };
}

function otherSections(
    item: CharacterItem,
    data: BaseItem,
    rareBook: { perk: PerkId; unlocked: boolean } | undefined,
    t: TFunction,
): TextSection[] {
    if (data.TYPE === 'ammo') {
        const weapons = Object.values(weapon).filter(w => w.AMMO_TYPE === data.ID);
        return [{ text: `${t('ammoUsedBy')}:\n${weapons.map(w => t(w.ID)).join(', ')}` }];
    }

    const sections: TextSection[] = [{ text: t(`${item.id}Description`) }];
    // Magazines and rare books: what reading them grants (rules text, not automated yet)
    if (data.CATEGORY === 'magazine') {
        sections.push(
            {
                label: t('magazinePerkTemporary'),
                text: t(`${item.id}Effect`, { defaultValue: '' }),
            },
            {
                label: t('magazinePerkLearned'),
                text: t(`${item.id}Learned`, { defaultValue: '' }),
            },
        );
    } else if (rareBook) {
        // The perk itself lives in perks.csv, flagged rarePerk
        const unlocked = rareBook.unlocked ? `\n${t('rareBookAlreadyUnlocked')}` : '';
        sections.push({
            label: t('rareBookPerk'),
            text: `${t(rareBook.perk)}\n${t(`${rareBook.perk}Description`)}${unlocked}`,
        });
    }
    return sections.filter(section => section.text);
}

/**
 * Resolves everything an item card shows. Returns null for an unknown item ID.
 * With a roller (the companion's attacks), weapon stats are the roller's, not the player's.
 */
export function buildItemView(
    characterItem: CharacterItem | CustomItem,
    character: Character,
    t: TFunction,
    roller?: RollerType,
): ItemView | null {
    const name = getCanonicalDisplayName(characterItem, t);

    if (!('id' in characterItem)) {
        const description = characterItem.description ?? t('noDescription');
        return {
            kind: 'custom',
            item: characterItem,
            name,
            cost: characterItem.COST,
            weight: characterItem.WEIGHT,
            rarity: characterItem.RARITY,
            description,
            isModdable: false,
            tags: [],
            sections: [{ text: description }],
        };
    }

    const item = characterItem;
    const stats = getWeaponStats(character, item, false, roller);
    // Weapons take their data from the stats, so header and body read the same values
    const data = stats?.itemData ?? getCharacterItemData(item, character);
    if (!data) {
        return null;
    }

    const common = {
        name,
        cost: data.COST,
        weight: data.WEIGHT,
        rarity: data.RARITY,
        description: formatDescription(t(`${data.ID}Description`)),
        isModdable: false,
        tags: [],
    };

    if (stats) {
        return {
            ...common,
            kind: 'weapon',
            item,
            data: stats.itemData,
            stats,
            // Custom weapons have no database mod slots; a companion's attacks take no mods
            isModdable: !item.definition && !roller,
            tags: [
                ...stats.itemData.EFFECTS.map(effect => effectTag(effect, t)),
                ...stats.itemData.QUALITIES.map(quality => qualityTag(quality, t)),
                ...stats.legendaryMods.map(mod => ({
                    key: mod,
                    text: t(mod),
                    tooltipId: `${mod}Description`,
                    color: 'var(--warning-color)',
                })),
            ],
        };
    }
    if (isType(data, 'apparel')) {
        return {
            ...common,
            kind: 'apparel',
            item,
            data,
            isModdable: !item.definition,
            // Stat operations are already folded into the numbers and explained in the description.
            tags: data.EFFECTS.filter(effect => !isApparelStatOperation(effect)).map(effect =>
                effect === 'effectSpecialMaxWeight'
                    ? carryWeightTag(data, character.effectiveSpecial.strength, t)
                    : effectTag(effect, t),
            ),
        };
    }
    if (isType(data, 'aid')) {
        return { ...common, kind: 'aid', item, data };
    }
    if (isType(data, 'ammo') || isType(data, 'other')) {
        const perk = getRareBookPerk(item.id);
        const rareBook = perk
            ? { perk, unlocked: character.unlockedRarePerks.includes(perk) }
            : undefined;
        return {
            ...common,
            kind: 'other',
            item,
            data,
            rareBook,
            sections: otherSections(item, data, rareBook, t),
        };
    }
    return null;
}

export function useItemView(
    characterItem: CharacterItem | CustomItem,
    roller?: RollerType,
): ItemView | null {
    const { character } = useCharacter();
    const { t } = useTranslation();
    return useMemo(
        () => buildItemView(characterItem, character, t, roller),
        [characterItem, character, t, roller],
    );
}
