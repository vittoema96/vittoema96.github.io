import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useState } from 'react';
import AppHeaderPopup from '@/app/shell/AppHeaderPopup.tsx';
import { useWeightUnit } from '@/app/settings/useWeightUnit.ts';
import { formatWeight } from '@/shared/utils/weight.ts';

function AppHeaderData() {
    const [isPopupOpen, setIsPopupOpen] = useState(false);

    const { character } = useCharacter();
    const weightUnit = useWeightUnit();

    const { effectiveMaxHp } = character;
    const hasRads = character.rads > 0;
    return (
        <>
            <div className="app-header-data" onClick={() => setIsPopupOpen(true)}>
                <HeaderInfoRow
                    icon="hp"
                    value={character.currentHp}
                    valueTot={effectiveMaxHp}
                    valueTotDanger={hasRads}
                    useBorder
                />
                <HeaderInfoRow icon="caps" value={character.caps} useBorder />
                <HeaderInfoRow
                    icon="weight"
                    value={formatWeight(character.currentWeight, weightUnit)}
                    valueTot={formatWeight(character.maxWeight, weightUnit)}
                    valueDanger={character.currentWeight > character.maxWeight}
                />
            </div>

            {isPopupOpen && <AppHeaderPopup onClose={() => setIsPopupOpen(false)} />}
        </>
    );
}

function HeaderInfoRow({
    icon,
    value,
    valueTot,
    useBorder,
    valueTotDanger,
    valueDanger,
}: Readonly<{
    icon: string;
    value: number | string;
    valueTot?: number | string;
    useBorder?: boolean;
    valueTotDanger?: boolean;
    valueDanger?: boolean;
}>) {
    return (
        <div
            className={`row app-header-data__row${useBorder ? ' app-header-data__row--border' : ''}`}
        >
            <div className="themed-svg icon-s" data-icon={icon}></div>
            <div className="u-flex-grow">
                <span className={valueDanger ? 'text-warning' : ''}>{value}</span>
                {valueTot && (
                    <span className={valueTotDanger ? 'text-warning' : ''}> / {valueTot}</span>
                )}
            </div>
        </div>
    );
}

export default AppHeaderData;
