import { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import StatGear from '@/app/character/StatGear.tsx';
import StatEditBar from '@/app/character/StatEditBar.tsx';
import { StatSelection } from '@/app/character/useStatEdit.ts';
import { CharacterItem, CompanionId } from '@/features/character/model/types.ts';
import { COMPANION_TYPES } from '@/features/character/companions.ts';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { FitText } from '@/shared/ui/FitText.tsx';
import Button from '@/shared/ui/Button.tsx';
import './CompanionTab.css';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import { COMPANION_SKILLS, CompanionSkillType } from '@/features/character/model/companion.ts';
import { allItems, companionPerks } from '@/data';
import { isType } from '@/features/item/utils.ts';
import { updateCompanion } from '@/features/character/save/companion.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';

/**
 * Companion Tab - Shows companion stats and info
 * Visible when player has a companion (controlled by perk in future)
 */
function CompanionTab() {
    const { t } = useTranslation();
    const { character, updateCharacter, readOnly } = useCharacter();
    const companion = character.companion!; // TODO better check for companion existence
    const { showD20Popup } = usePopup();
    const [isEditing, setIsEditing] = useState(false);
    // Edit mode: BODY or MIND, changed by the stepper bar
    const [selection, setSelection] = useState<StatSelection>(null);

    // Local state for HP input (to allow empty string for deletion)
    const [hpInput, setHpInput] = useInputNumberState(companion.currentHp);

    // Update hpInput when companion.currentHp changes (e.g., when loading a character)
    useEffect(() => {
        setHpInput(companion.currentHp);
    }, [companion.currentHp]);

    // Memoize companionDefault
    const companionDefault = useMemo(() => COMPANION_TYPES[companion.type], [companion.type]);

    // Calculate perk slots: 1 every 5 levels
    const perkSlots = Math.floor(character.level / 5);

    const bodyBonus = companion.special.body - companionDefault.special.body;
    const maxHp = companionDefault.maxHp + (character.level - 1) + bodyBonus;

    // Handle perk selection
    const handlePerkChange = (slotIndex: number, perkId: string) => {
        updateCharacter(
            updateCompanion(companion.type, current => {
                const newPerks: (string | undefined)[] = [...current.perks]; // TODO CompanionPerkType
                newPerks[slotIndex] = perkId === 'none' ? undefined : perkId;
                return { perks: newPerks.filter(p => p !== undefined) };
            }),
        );
    };

    const getAvailablePerksForSlot = (currentSlotIndex: number): string[] => {
        const allCompanionPerks = sortByLocalizedLabel(Object.keys(companionPerks), t);
        return allCompanionPerks.filter(perk => {
            if (companion.perks[currentSlotIndex] === perk) {
                return true;
            }
            // Don't allow selecting same perk in multiple slots
            return !companion.perks.some(
                (selected, index) => index !== currentSlotIndex && selected === perk,
            );
        });
    };

    // Handle attack click - opens D20 popup with companion weapon (no ammo consumption)
    const handleAttackClick = (attackItem: CharacterItem) => {
        // Find the weapon definition in companion type to get the correct skill
        const companionWeapon = companionDefault.items.find(w => w.id === attackItem.id);
        if (companionWeapon) {
            // Use the skill defined in companion type (melee/guns/other)
            showD20Popup({
                skillId: companionWeapon.skill,
                usingItem: attackItem,
                roller: 'companion',
            });
        }
    };

    // Calculate available companion SPECIAL points
    const companionSpecialPoints = Math.floor((character.level - 1) / 2);
    const baseSpecialSum = companionDefault.special.body + companionDefault.special.mind;
    const currentSpecialSum = companion.special.body + companion.special.mind;
    const usedSpecialPoints = currentSpecialSum - baseSpecialSum;
    const remainingSpecialPoints = companionSpecialPoints - usedSpecialPoints;

    return (
        <section className="tabContent">
            {/* Companion Type Selector */}
            <div className="row l-spaceBetween u-mb-xs">
                <select
                    value={companion.type}
                    onChange={e =>
                        updateCharacter({
                            activeCompanionId: e.target.value as CompanionId,
                        })
                    }
                    className="u-flex-grow"
                >
                    {sortByLocalizedLabel(Object.keys(character.companions), t).map(companion => (
                        <option key={companion} value={companion}>
                            {t(companion)}
                        </option>
                    ))}
                </select>
            </div>

            {/* Companion Name (editable) and HP */}
            <div className="row l-spaceBetween u-mb-s">
                <input
                    type="text"
                    value={companion.name}
                    onChange={e =>
                        updateCharacter(updateCompanion(companion.type, { name: e.target.value }))
                    }
                    placeholder={t(companion.type)}
                    className="u-flex-grow u-mr-m"
                />
                <div className="inline-control">
                    <span>{t('hp')}:</span>
                    <input
                        type="number"
                        value={hpInput}
                        onChange={e => {
                            const value = e.target.value;
                            // Allow empty string temporarily
                            if (value === '') {
                                setHpInput('');
                                return;
                            }
                            const numValue = Number(value);
                            if (!Number.isNaN(numValue) && numValue >= 0) {
                                setHpInput(numValue);
                                updateCharacter(
                                    updateCompanion(companion.type, { currentHp: numValue }),
                                );
                            }
                        }}
                        onBlur={() => {
                            // On blur, if empty or invalid, restore previous value
                            if (hpInput === '' || hpInput < 0) {
                                setHpInput(companion.currentHp);
                            }
                        }}
                        className="companion-tab__hp-input"
                    />
                    <span>/{maxHp}</span>
                </div>
            </div>

            {/* Available SPECIAL Points (only when editing) */}
            {isEditing && (
                <div
                    className={`inventory-list__controls row l-distributed${remainingSpecialPoints < 0 ? ' text-failure' : ''}`}
                >
                    <span className="h4">{t('availableSpecial')}</span>
                    <span className="h4">{remainingSpecialPoints}</span>
                </div>
            )}

            {/* BODY/MIND Stats */}
            <div id="c-special">
                {(['body', 'mind'] as const).map(statType => (
                    <StatGear
                        key={statType}
                        statType={statType}
                        isEditing={isEditing}
                        selected={selection?.id === statType}
                        onSelect={() =>
                            setSelection(prev =>
                                prev?.id === statType ? null : { kind: 'special', id: statType },
                            )
                        }
                    />
                ))}
            </div>

            {/* Edit Stats Button - Right after SPECIAL/BODY-MIND (not on a read-only sheet) */}
            {!readOnly && (
                <Button
                    active={isEditing}
                    onClick={() => {
                        setIsEditing(!isEditing);
                        setSelection(null);
                    }}
                >
                    {isEditing ? t('stopEditing') : t('editStats')}
                </Button>
            )}

            {/* Compact Stats Row: Melee/Guns/Other + Init/Def */}
            <div className={'row l-distributed'}>
                {[
                    {
                        columnLabel: 'skills',
                        children: COMPANION_SKILLS.map((skillType: CompanionSkillType) => {
                            // TODO only non "creature" companions can increase skill points
                            return (
                                <button
                                    key={skillType}
                                    className="row l-distributed l-lastSmall skill"
                                    onClick={() => {
                                        if (!isEditing) {
                                            // Roll a d20 using the companion's sheet for this skill
                                            showD20Popup({
                                                skillId: skillType,
                                                roller: 'companion',
                                            });
                                        }
                                    }}
                                >
                                    <span>{t(skillType)}</span>
                                    <span>{companion.skills[skillType]}</span>
                                </button>
                            );
                        }),
                    },
                    {
                        columnLabel: 'derivedStats',
                        children: [
                            { label: 'level', value: character.level },
                            { label: 'initiative', value: character.initiative },
                            { label: 'defense', value: companionDefault.defense },
                        ].map(({ label, value }) => (
                            <div
                                key={label}
                                className="buttonlike row l-distributed l-lastSmall skill u-bg-secondary"
                            >
                                <span>{t(label)}</span>
                                <span>{value}</span>
                            </div>
                        )),
                    },
                ].map(({ columnLabel, children }) => (
                    <div className={'stack l-distributed u-height-full'} key={columnLabel}>
                        <FitText
                            wrap
                            center={false}
                            minSize={10}
                            maxSize={15}
                            className="u-max-width-80"
                        >
                            {t(columnLabel)}
                        </FitText>
                        {children}
                    </div>
                ))}
            </div>

            {/* Damage Reduction by Type */}
            <div>
                <SectionHeader level="sub" title={t('damageReductionFull')} />
                <div className="row l-spaceEvenly">
                    <div className="derived-stat">
                        <span>
                            <i className="fas fa-shield-halved" title={t('physical')}></i>
                        </span>
                        <DRValue value={companionDefault.dr.physical} />
                    </div>
                    <div className="derived-stat">
                        <span>
                            <i className="fas fa-bolt" title={t('energy')}></i>
                        </span>
                        <DRValue value={companionDefault.dr.energy} />
                    </div>
                    <div className="derived-stat">
                        <span>
                            <i className="fas fa-radiation" title={t('radiation')}></i>
                        </span>
                        <DRValue value={companionDefault.dr.radiation} />
                    </div>
                    <div className="derived-stat">
                        <span>{t('poison')}</span>
                        <DRValue value={companionDefault.dr.poison} />
                    </div>
                </div>
            </div>

            {/* Attack Items - Clickable */}
            <div>
                <SectionHeader level="sub" title={t('attacks')} />
                <section>
                    {companion.items.map(attack => {
                        const weaponData = allItems[attack.id];
                        const displayName = attack.customName || t(weaponData?.ID ?? attack.id);

                        return (
                            <button
                                key={attack.id}
                                className="row l-distributed skill u-cursor-pointer"
                                onClick={() => handleAttackClick(attack)}
                            >
                                <span>{displayName}</span>
                                {weaponData && isType(weaponData, 'weapon') && (
                                    <>
                                        <span>{weaponData.DAMAGE_RATING}CD</span>
                                        <span className="u-font-xs u-opacity-80">
                                            {weaponData.EFFECTS.join(', ') || '-'}
                                        </span>
                                    </>
                                )}
                            </button>
                        );
                    })}
                </section>
            </div>

            {/* Perks - Selectable */}
            <div>
                <SectionHeader
                    level="sub"
                    title={`${t('perks')} (${companion.perks.filter(Boolean).length}/${perkSlots})`}
                />
                <div className="stack u-gap-s">
                    {Array.from({ length: perkSlots }, (_, index) => {
                        const selectedPerk = companion.perks[index];
                        const availablePerks = getAvailablePerksForSlot(index);

                        return (
                            <div key={index} className="stack u-gap-xs">
                                {/* Perk Selector */}
                                <select
                                    value={selectedPerk || 'none'}
                                    onChange={e => handlePerkChange(index, e.target.value)}
                                    className={`u-width-full u-padding-s u-font-s${selectedPerk ? ' text-bold' : ''}`}
                                >
                                    <option value="none">
                                        {selectedPerk ? t('noPerk') : '+ ' + t('selectPerk')}
                                    </option>
                                    {availablePerks.map(perk => (
                                        <option key={perk} value={perk}>
                                            {t(perk)}
                                        </option>
                                    ))}
                                </select>

                                {/* Perk Description */}
                                {selectedPerk && (
                                    <div className="description-box">
                                        {t(selectedPerk + 'Description')}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* BODY/MIND stepper; last, so it pins over the tab's bottom edge */}
            {isEditing && <StatEditBar selection={selection} />}
        </section>
    );
}

const DRValue = ({ value }: { value: number }) => {
    const { t } = useTranslation();

    return (
        <span>
            {value === Infinity ? (
                <i className="fas fa-infinity" aria-label={t('immune')} title={t('immune')} />
            ) : (
                value
            )}
        </span>
    );
};

export default CompanionTab;
