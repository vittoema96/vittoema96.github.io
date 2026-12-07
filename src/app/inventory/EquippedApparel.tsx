import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { GenericBodyPart } from '@/features/item/types.ts';
import { mapItemLocations } from '@/features/item/apparel.ts';
import { getDisplayName } from '@/features/item/display.ts';
import { isType, getItemDefinition } from '@/features/item/utils.ts';
import './EquippedApparel.css';

type LocationLabel = GenericBodyPart | 'arms' | 'legs';

const PAIRS = [
    ['leftArm', 'rightArm', 'arms'],
    ['leftLeg', 'rightLeg', 'legs'],
] as const;

/** Covered parts in body order, with a left/right pair shown as one label. */
function getLocationLabels(covered: GenericBodyPart[]): LocationLabel[] {
    const labels: LocationLabel[] = [];
    covered.forEach(part => {
        const pair = PAIRS.find(([left, right]) => part === left || part === right);
        if (!pair) {
            labels.push(part);
        } else if (covered.includes(pair[0]) && covered.includes(pair[1])) {
            if (!labels.includes(pair[2])) {
                labels.push(pair[2]);
            }
        } else {
            labels.push(part);
        }
    });
    return labels;
}

/**
 * Compact list of the equipped apparel: one row per piece, with the body parts it covers.
 */
function EquippedApparel() {
    const { t } = useTranslation();
    const { character } = useCharacter();
    const bodyParts = Array.from(character.origin.bodyParts);

    const rows = character.items.flatMap(item => {
        const itemData = getItemDefinition(item);
        if (!item.equipped || !isType(itemData, 'apparel')) {
            return [];
        }
        const locations = mapItemLocations(itemData.LOCATIONS_COVERED, item.side);
        const covered = bodyParts.filter(part => locations.includes(part));
        if (!covered.length) {
            return [];
        }
        return [
            {
                key: item.uid ?? `${item.id}_${item.side}`,
                // The side is in the location label, so the name leaves it out
                name: getDisplayName({ ...item, side: undefined }, t),
                order: bodyParts.indexOf(covered[0]!),
                labels: getLocationLabels(covered),
            },
        ];
    });

    if (!rows.length) {
        return null;
    }

    rows.sort((a, b) => a.order - b.order);

    return (
        <ul className="equipped-apparel section-label" data-label={t('equippedArmor')}>
            {rows.map(row => (
                <li key={row.key} className="equipped-apparel__row">
                    <span className="equipped-apparel__name">{row.name}</span>
                    <span className="equipped-apparel__locations">
                        {row.labels.map(label => t(label)).join(' · ')}
                    </span>
                </li>
            ))}
        </ul>
    );
}

export default EquippedApparel;
