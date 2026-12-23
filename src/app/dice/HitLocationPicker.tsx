import { useTranslation } from 'react-i18next';
import OptionStrip from '@/app/dice/OptionStrip.tsx';
import type { BodyPart } from '@/features/item/types.ts';

/** In the order of the Hit Locations table, with the short name where the full one is long. */
const LOCATIONS: { part: BodyPart; label: string }[] = [
    { part: 'head', label: 'head' },
    { part: 'torso', label: 'torso' },
    { part: 'leftArm', label: 'leftArmShort' },
    { part: 'rightArm', label: 'rightArmShort' },
    { part: 'leftLeg', label: 'leftLegShort' },
    { part: 'rightLeg', label: 'rightLegShort' },
];

interface HitLocationPickerProps {
    value: BodyPart;
    onChange: (part: BodyPart) => void;
}

/** The six hit locations a player can aim at. */
function HitLocationPicker({ value, onChange }: Readonly<HitLocationPickerProps>) {
    const { t } = useTranslation();
    return (
        <OptionStrip
            label={t('hitLocation')}
            options={LOCATIONS.map(({ part, label }) => ({
                id: part,
                text: t(label),
                name: t(part),
            }))}
            value={value}
            onChange={onChange}
        />
    );
}

export default HitLocationPicker;
