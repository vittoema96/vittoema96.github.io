import React from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { SpecialType } from '@/features/character/model/special.ts';
import { CompanionSpecialType } from '@/features/character/model/companion.ts';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useSpecialEdit } from '@/app/character/useStatEdit.ts';

interface StatGearProps {
    statType: CompanionSpecialType | SpecialType;
    isEditing?: boolean;
    /** Edit mode: this gear is the one the stepper bar changes */
    selected?: boolean;
    /** Edit mode: tapping the gear selects it for the stepper bar */
    onSelect?: (() => void) | undefined;
    children?: React.ReactNode;
}

/**
 * One SPECIAL (or companion BODY/MIND) gear. In edit mode it shows value/max and a tap selects
 * it; the value is changed by the stepper bar (StatEditBar).
 */
function StatGear({
    statType,
    isEditing = false,
    selected = false,
    onSelect,
    children,
}: Readonly<StatGearProps>) {
    const { t } = useTranslation();
    const { showConfirm } = usePopup();
    const { character, replenishLuck } = useCharacter();
    // Implant bonus: value and maxValue include it, the saved (allocated) value does not
    const { value, isLowered, allocated, implantBonus, maxValue } = useSpecialEdit(statType);

    // Handle current luck replenish
    const handleLuckReplenish = () => {
        if (!isEditing) {
            showConfirm(t('replenishLuckConfirm'), replenishLuck);
        }
    };

    const style = {
        cursor: isEditing ? 'pointer' : 'default',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        aspectRatio: 1,
    } as const;

    let valueText = `${value}`;
    if (isEditing) {
        valueText =
            implantBonus > 0
                ? `${allocated}+${implantBonus}/${maxValue}`
                : `${allocated}/${maxValue}`;
    }

    return (
        <div
            onClick={isEditing ? onSelect : undefined}
            className={`special${isEditing ? ' is-editable' : ''}${isEditing && selected ? ' is-selected' : ''}`}
            style={style}
            aria-pressed={isEditing ? selected : undefined}
        >
            <span className="special__name">{t(statType)}</span>
            <span
                className={isLowered && !isEditing ? 'text-warning' : undefined}
                style={{ fontSize: '24cqw' }}
            >
                {valueText}
            </span>
            {statType === 'luck' && (
                <div
                    className="themed-svg sub-special"
                    onClick={e => {
                        e.stopPropagation();
                        handleLuckReplenish();
                    }}
                    style={style}
                >
                    <span style={{ fontSize: '24cqw' }}>{character.currentLuck}</span>
                </div>
            )}
            {children}
        </div>
    );
}

export default StatGear;
