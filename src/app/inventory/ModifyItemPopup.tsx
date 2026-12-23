import { getCharacterItemData } from '@/features/character/calculations/equipment.ts';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useTooltip } from '@/shared/ui/TooltipContext.tsx';
import { CharacterItem } from '@/features/character/model/types.ts';
import { MOD_RARITIES, MOD_RARITY_NAMES, ModItem, ModRarity } from '@/features/item/types.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import ModTooltipContent from '@/app/inventory/ModTooltipContent.tsx';
import Skill from '@/app/character/Skill.tsx';
import { isCharacterSkill, SkillType } from '@/features/character/model/skills.ts';
import { getMaxRobotModules } from '@/features/character/feats/rules.ts';
import { isType, isUnacquirable } from '@/features/item/utils.ts';
import { fitsLegendaryArmor } from '@/features/item/apparel.ts';
import { allItems, legendaryEffects } from '@/data/index.ts';
import { setItemMods, setRobotPlating } from '@/features/character/save/inventoryOps.ts';
import { hasStack } from '@/app/inventory/useItemManagement.ts';
import { getCurrencyUpdate } from '@/features/character/save/currency.ts';
import { useWeightUnit } from '@/app/settings/useWeightUnit.ts';
import { formatWeight } from '@/shared/utils/weight.ts';
import './ModifyItemPopup.css';

/**
 * Popup for modifying weapons and armor with mods
 * Uses dropdown selectors for each mod slot
 */
export interface ModifyItemPopupProps {
    onClose: () => void;
    characterItem: CharacterItem;
    /**
     * Draft mode, for an item not owned yet (add and buy popups): confirm returns the chosen mods
     * instead of saving them. Nothing to pay and no skill check: the mods are part of the item.
     */
    onApply?: (mods: string[]) => void;
}

interface SlotOption {
    id: string;
    effects: string[];
    cost: number;
    complexity: number | '-';
    rarity: ModRarity | '-';
    skill: string;
    perks: string[];
}

/**
 * Options grouped by recipe rarity, most common first, then those without a value.
 * Every group has its header, even when it is the only one; options with no rarity at all
 * (legendary effects) get none.
 */
function groupByRarity(mods: SlotOption[]): [string | undefined, SlotOption[]][] {
    const groups: [string, SlotOption[]][] = [
        ...MOD_RARITIES.map((rarity): [string, SlotOption[]] => [
            MOD_RARITY_NAMES[rarity],
            mods.filter(mod => mod.rarity === rarity),
        ]),
        ['unknown', mods.filter(mod => mod.rarity === '-')],
    ];
    const used = groups.filter(([, group]) => group.length > 0);
    return used.length === 1 && used[0]![0] === 'unknown' ? [[undefined, mods]] : used;
}

interface SlotData {
    availableMods: SlotOption[];
    appliedMod: SlotOption | undefined;
    selectedMod: SlotOption | undefined;
    buy: boolean | undefined;
}

function ModifyItemPopup({ onClose, characterItem, onApply }: Readonly<ModifyItemPopupProps>) {
    const isDraft = onApply !== undefined;
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();
    const { showAlert } = usePopup();
    const weightUnit = useWeightUnit();
    // Same data as the cards
    const itemData = getCharacterItemData(characterItem, character);

    const { showTooltip } = useTooltip();

    const [slotsData, setSlotsData] = useState(() => {
        const result: Record<string, SlotData> = {};

        if (!isType(itemData, 'weapon') && !isType(itemData, 'apparel')) {
            return result;
        }

        const appliedRobotModules = characterItem.mods.filter(modId => {
            const modData = allItems[modId];
            return isType(modData, 'mod') && modData.CATEGORY === 'modSlotRobotModule';
        });
        // Modules over the limit (installed under another origin) stay until the player removes them
        const robotModuleSlots = Math.max(
            getMaxRobotModules(character.perks, character.traits, character.origin),
            appliedRobotModules.length,
        );

        itemData.AVAILABLE_MODS.forEach(modId => {
            const modData = allItems[modId];
            if (isType(modData, 'mod')) {
                const data: SlotOption = {
                    id: modData.ID,
                    effects: modData.EFFECTS,
                    cost: Number(modData.COST) || 0,
                    complexity: modData.COMPLEXITY,
                    rarity: modData.RARITY,
                    skill: modData.SKILL ?? '',
                    perks: modData.PERKS ?? [],
                };

                if (modData.CATEGORY === 'modSlotRobotModule') {
                    for (let index = 0; index < robotModuleSlots; index++) {
                        const slot = (result[`modSlotRobotModule#${index}`] ??= {
                            availableMods: [],
                            appliedMod: undefined,
                            selectedMod: undefined,
                            buy: false,
                        });
                        slot.availableMods.push(data);
                    }
                } else {
                    const slot = (result[modData.CATEGORY] ??= {
                        availableMods: [],
                        appliedMod: undefined,
                        selectedMod: undefined,
                        buy: false,
                    });
                    slot.availableMods.push(data);
                    if (characterItem.mods.includes(data.id)) {
                        slot.appliedMod = data;
                        slot.selectedMod = data;
                    }
                }
            }
        });

        appliedRobotModules.forEach((modId, index) => {
            const slot = result[`modSlotRobotModule#${index}`];
            const appliedMod = slot?.availableMods.find(mod => mod.id === modId);
            if (slot && appliedMod) {
                slot.appliedMod = appliedMod;
                slot.selectedMod = appliedMod;
            }
        });

        Object.values(legendaryEffects)
            .filter(
                effect =>
                    !isUnacquirable(itemData) &&
                    effect.FOR_TYPE === itemData.TYPE &&
                    // Weapon properties name weapon categories, armor ones body locations
                    (isType(itemData, 'apparel')
                        ? fitsLegendaryArmor(itemData, effect.FOR_CATEGORY)
                        : effect.FOR_CATEGORY.includes(itemData.CATEGORY)),
            )
            .sort((a, b) => t(a.ID).localeCompare(t(b.ID)))
            .forEach(effect => {
                const slot = (result['modSlotLegendary'] ??= {
                    availableMods: [],
                    appliedMod: undefined,
                    selectedMod: undefined,
                    buy: undefined,
                });
                const data: SlotOption = {
                    id: effect.ID,
                    effects: effect.EFFECTS,
                    cost: 0,
                    complexity: '-',
                    rarity: '-',
                    skill: '',
                    perks: [],
                };
                slot.availableMods.push(data);
                if (characterItem.mods.includes(data.id)) {
                    slot.appliedMod = data;
                    slot.selectedMod = data;
                }
            });
        return result;
    });

    if (!itemData) {
        return;
    }

    // Calculate total cost of mods to buy
    const calculateCost = () => {
        let totalCost = 0;
        Object.values(slotsData).forEach(data => {
            if (data.selectedMod && data.buy) {
                totalCost += data.selectedMod.cost;
            }
        });
        return totalCost;
    };

    // Get preview of modified item data
    // Mods no slot offers (e.g. the built-in Mr Handy arm) can't be edited here: keep them.
    const offeredMods = new Set(
        Object.values(slotsData).flatMap(data => data.availableMods.map(option => option.id)),
    );
    const lockedMods = characterItem.mods.filter(modId => !offeredMods.has(modId));
    const getSelectedMods = () => [
        ...Object.values(slotsData).flatMap(data =>
            data.selectedMod ? [data.selectedMod.id] : [],
        ),
        ...lockedMods,
    ];

    const getPreviewData = () => {
        const newMods = getSelectedMods();
        const previewItem = { ...characterItem, mods: newMods };
        return getCharacterItemData(previewItem, character);
    };

    const handleConfirm = () => {
        const newMods = getSelectedMods();
        if (isDraft) {
            onApply(newMods);
            return;
        }
        const totalCost = calculateCost();

        if (totalCost > 0 && character.caps < totalCost) {
            showAlert(t('notEnoughCaps'));
            return;
        }

        const { uid } = characterItem;
        if (!uid) {
            return;
        }
        // Robot body parts share one plating: changing it here moves every other part too.
        const platingData = slotsData['modSlotRobotPlating'];
        const platingChanged = platingData?.selectedMod?.id !== platingData?.appliedMod?.id;
        const isPlatingChange = itemData.CATEGORY === 'robotPart' && platingChanged;
        // Charge only if the item is still there (it may have been merged while the popup was open).
        updateCharacter(prev =>
            hasStack(prev, uid)
                ? {
                      ...(isPlatingChange
                          ? setRobotPlating(prev, uid, newMods, platingData?.selectedMod?.id)
                          : setItemMods(prev, uid, newMods, 1)),
                      ...getCurrencyUpdate(prev, { caps: totalCost }, -1),
                  }
                : {},
        );
    };

    // Show mod info tooltip
    const onModInfoClick = (e: React.MouseEvent<HTMLButtonElement>, modData: SlotOption) => {
        e.stopPropagation();

        showTooltip(
            <ModTooltipContent
                modId={modData.id}
                effects={modData.effects}
                complexity={modData.complexity}
                skill={modData.skill}
                perks={modData.perks}
            />,
            e.currentTarget,
        );
    };

    const previewData = getPreviewData();
    const totalCost = calculateCost();
    const useTwoColumns = Object.keys(slotsData).length > 3;
    const hasModChanges = Object.values(slotsData).some(
        data => data.selectedMod?.id !== data.appliedMod?.id,
    );

    const requiredSkills: SkillType[] = Array.from(
        new Set(
            Object.values(slotsData)
                .filter(data => data.selectedMod?.id !== data.appliedMod?.id)
                .map(data => data.selectedMod?.skill)
                .filter((skill): skill is SkillType => Boolean(skill) && isCharacterSkill(skill)),
        ),
    ).sort((a, b) => t(a).localeCompare(t(b)));

    // TODO (CRITICAL): for mod crafting, "survival" checks should use INT instead of END.
    // Current Skill component maps survival -> endurance via getSpecialFromSkill().

    return (
        <BasePopup
            title={itemData.ID}
            onConfirm={handleConfirm}
            onClose={onClose}
            confirmDisabled={!isDraft && totalCost > character.caps}
            size="wide"
        >
            {/* Compact Stats Bar */}
            <div className="mod-stats-bar">
                {/* Weapons: 2x2 grid (damage, fire rate, weight, cost) */}
                {isType(itemData, 'weapon') && isType(previewData, 'weapon') && (
                    <>
                        <div className="mod-stat-row">
                            <div className="mod-stat">
                                <span className="mod-stat-label">{t('damage')}</span>
                                <span className="mod-stat-value">
                                    {itemData.DAMAGE_RATING}d6
                                    {previewData.DAMAGE_RATING !== itemData.DAMAGE_RATING && (
                                        <span className="mod-stat-change">
                                            {previewData.DAMAGE_RATING > itemData.DAMAGE_RATING
                                                ? '+'
                                                : ''}
                                            {previewData.DAMAGE_RATING - itemData.DAMAGE_RATING}
                                        </span>
                                    )}
                                </span>
                            </div>
                            {
                                // TODO is it possible to change from no fire rate to fire rate?
                                itemData.FIRE_RATE !== '-' && previewData.FIRE_RATE !== '-' && (
                                    <div className="mod-stat">
                                        <span className="mod-stat-label">{t('fireRate')}</span>
                                        <span className="mod-stat-value">
                                            {itemData.FIRE_RATE}
                                            {previewData.FIRE_RATE !== itemData.FIRE_RATE && (
                                                <span className="mod-stat-change">
                                                    {previewData.FIRE_RATE > itemData.FIRE_RATE
                                                        ? '+'
                                                        : ''}
                                                    {previewData.FIRE_RATE - itemData.FIRE_RATE}
                                                </span>
                                            )}
                                        </span>
                                    </div>
                                )
                            }
                        </div>
                        <div className="mod-stat-row">
                            <div className="mod-stat">
                                <span className="mod-stat-label">{t('weight')}</span>
                                <span className="mod-stat-value">
                                    {formatWeight(Number(itemData.WEIGHT) || 0, weightUnit)}
                                    {previewData.WEIGHT !== itemData.WEIGHT && (
                                        <span className="mod-stat-change">
                                            {previewData.WEIGHT > itemData.WEIGHT ? '+' : ''}
                                            {formatWeight(
                                                (Number(previewData.WEIGHT) || 0) -
                                                    (Number(itemData.WEIGHT) || 0),
                                                weightUnit,
                                            )}
                                        </span>
                                    )}
                                </span>
                            </div>
                            <div className="mod-stat">
                                <span className="mod-stat-label">{t('cost')}</span>
                                <span className="mod-stat-value">{itemData.COST}</span>
                            </div>
                        </div>
                    </>
                )}
                {/* Armor: Resistances row (3 items) + Weight/Cost row (2 items) */}
                {isType(itemData, 'apparel') && isType(previewData, 'apparel') && (
                    <>
                        <div className="mod-stat-row">
                            {itemData.PHYSICAL_RES !== undefined && (
                                <div className="mod-stat">
                                    <span className="mod-stat-label">{t('physical')}</span>
                                    <span className="mod-stat-value">
                                        {itemData.PHYSICAL_RES}
                                        {previewData.PHYSICAL_RES !== itemData.PHYSICAL_RES && (
                                            <span className="mod-stat-change">
                                                {previewData.PHYSICAL_RES > itemData.PHYSICAL_RES
                                                    ? '+'
                                                    : ''}
                                                {previewData.PHYSICAL_RES - itemData.PHYSICAL_RES}
                                            </span>
                                        )}
                                    </span>
                                </div>
                            )}
                            {itemData.ENERGY_RES !== undefined && (
                                <div className="mod-stat">
                                    <span className="mod-stat-label">{t('energy')}</span>
                                    <span className="mod-stat-value">
                                        {itemData.ENERGY_RES}
                                        {previewData.ENERGY_RES !== itemData.ENERGY_RES && (
                                            <span className="mod-stat-change">
                                                {previewData.ENERGY_RES > itemData.ENERGY_RES
                                                    ? '+'
                                                    : ''}
                                                {previewData.ENERGY_RES - itemData.ENERGY_RES}
                                            </span>
                                        )}
                                    </span>
                                </div>
                            )}
                            {itemData.RADIATION_RES !== undefined && (
                                <div className="mod-stat">
                                    <span className="mod-stat-label">{t('radiation')}</span>
                                    <span className="mod-stat-value">
                                        {itemData.RADIATION_RES}
                                        {previewData.RADIATION_RES !== itemData.RADIATION_RES && (
                                            <span className="mod-stat-change">
                                                {previewData.RADIATION_RES > itemData.RADIATION_RES
                                                    ? '+'
                                                    : ''}
                                                {previewData.RADIATION_RES - itemData.RADIATION_RES}
                                            </span>
                                        )}
                                    </span>
                                </div>
                            )}
                        </div>
                        <div className="mod-stat-row">
                            <div className="mod-stat">
                                <span className="mod-stat-label">{t('weight')}</span>
                                <span className="mod-stat-value">
                                    {formatWeight(Number(itemData.WEIGHT) || 0, weightUnit)}
                                    {previewData.WEIGHT !== itemData.WEIGHT && (
                                        <span className="mod-stat-change">
                                            {previewData.WEIGHT > itemData.WEIGHT ? '+' : ''}
                                            {formatWeight(
                                                (Number(previewData.WEIGHT) || 0) -
                                                    (Number(itemData.WEIGHT) || 0),
                                                weightUnit,
                                            )}
                                        </span>
                                    )}
                                </span>
                            </div>
                            <div className="mod-stat">
                                <span className="mod-stat-label">{t('cost')}</span>
                                <span className="mod-stat-value">{itemData.COST}</span>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Mod Slots */}
            <div className={`mod-slots-container ${useTwoColumns ? 'mod-slots-two-columns' : ''}`}>
                {Object.entries(slotsData).map(([slot, data]) => {
                    const needsToBuy =
                        !isDraft &&
                        data.selectedMod !== undefined &&
                        data.buy !== undefined &&
                        !characterItem.mods.includes(data.selectedMod.id);
                    const robotModuleIndex = slot.match(/^modSlotRobotModule#(\d+)$/)?.[1];
                    const slotLabel =
                        robotModuleIndex !== undefined
                            ? t('modSlotRobotModule', { number: Number(robotModuleIndex) + 1 })
                            : t(slot);
                    const selectedByOtherRobotModule = new Set(
                        Object.entries(slotsData)
                            .filter(
                                ([otherSlot]) =>
                                    otherSlot.startsWith('modSlotRobotModule#') &&
                                    otherSlot !== slot,
                            )
                            .map(([, otherData]) => otherData.selectedMod?.id)
                            .filter((id): id is string => Boolean(id)),
                    );
                    const availableMods = sortByLocalizedLabel(
                        data.availableMods.filter(
                            mod =>
                                mod.id === data.selectedMod?.id ||
                                !selectedByOtherRobotModule.has(mod.id),
                        ),
                        t,
                        mod => mod.id,
                    );

                    return (
                        <div key={slot}>
                            {/* Header: slot label + info button */}
                            <div className="row l-spaceBetween u-padding-x-s">
                                <label className="u-font-xs u-text-start">{slotLabel}</label>
                                <div className="row u-width-auto">
                                    {data.selectedMod && (
                                        <IconButton
                                            variant="ghost"
                                            size="s"
                                            icon="fas fa-circle-info"
                                            label={t('description')}
                                            onClick={e => onModInfoClick(e, data.selectedMod!)}
                                        />
                                    )}
                                    {needsToBuy && (
                                        <div className="mod-slot-cost-area">
                                            <div className="mod-slot-cost-badge">
                                                <input
                                                    type="checkbox"
                                                    className="themed-svg icon-s"
                                                    data-icon="caps"
                                                    checked={data.buy ?? false}
                                                    onChange={e =>
                                                        setSlotsData({
                                                            ...slotsData,
                                                            [slot]: {
                                                                ...slotsData[slot]!,
                                                                buy: e.target.checked,
                                                            },
                                                        })
                                                    }
                                                />
                                                <span className="mod-cost-value">
                                                    {data.selectedMod?.cost ?? 0}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Mod selector */}
                            <select
                                className="mod-slot-select"
                                value={data.selectedMod?.id ?? ''}
                                onChange={e => {
                                    if (
                                        slot.startsWith('modSlotRobotModule#') &&
                                        selectedByOtherRobotModule.has(e.target.value)
                                    ) {
                                        return;
                                    }
                                    const newMod =
                                        allItems[e.target.value] ??
                                        legendaryEffects[e.target.value] ??
                                        undefined;
                                    let resolved: SlotOption | undefined = undefined;
                                    if (newMod) {
                                        const isMod = 'SKILL' in newMod;
                                        resolved = {
                                            id: newMod.ID,
                                            effects: { EFFECTS: [], ...newMod }.EFFECTS,
                                            cost: Number({ COST: 0, ...newMod }.COST) || 0,
                                            complexity: isMod
                                                ? (newMod as ModItem).COMPLEXITY
                                                : '-',
                                            rarity: isMod ? (newMod as ModItem).RARITY : '-',
                                            skill: isMod ? ((newMod as ModItem).SKILL ?? '') : '',
                                            perks: isMod ? (newMod as ModItem).PERKS : [],
                                        };
                                    }
                                    setSlotsData({
                                        ...slotsData,
                                        [slot]: {
                                            ...slotsData[slot]!,
                                            selectedMod: resolved,
                                            ...(slotsData[slot]?.buy === undefined
                                                ? {}
                                                : {
                                                      buy: Boolean(
                                                          resolved &&
                                                          slotsData[slot]?.appliedMod?.id !==
                                                              resolved.id,
                                                      ),
                                                  }),
                                        },
                                    });
                                }}
                            >
                                {slot !== 'modSlotRobotPlating' && (
                                    <option value="">{t('none')}</option>
                                )}
                                {groupByRarity(availableMods).map(([rarity, mods]) => {
                                    const options = mods.map(mod => (
                                        <option key={mod.id} value={mod.id}>
                                            {t(mod.id)}
                                        </option>
                                    ));
                                    return rarity ? (
                                        <optgroup key={rarity} label={t(`modRarity_${rarity}`)}>
                                            {options}
                                        </optgroup>
                                    ) : (
                                        options
                                    );
                                })}
                            </select>
                        </div>
                    );
                })}
            </div>

            {hasModChanges && !isDraft && (
                <>
                    <hr />

                    <div className="row stretch-row">
                        <div className="mod-total-section u-flex-grow">
                            <span className="mod-total-label">
                                {t('totalCost') || 'Total Cost'}:
                            </span>
                            <span className="mod-total-value">
                                <span className="themed-svg icon-s" data-icon="caps"></span>
                                {totalCost}
                            </span>
                        </div>

                        {requiredSkills.length > 0 && (
                            <div className="stack no-gap u-flex-grow">
                                {requiredSkills.map(skillId => (
                                    <Skill key={skillId} skillId={skillId} isEditing={false} />
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}
        </BasePopup>
    );
}

export default ModifyItemPopup;
