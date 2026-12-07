import { useTranslation } from 'react-i18next';

const RARITY_LEVELS = [0, 1, 2, 3, 4, 5, 6];

/** Rarity options of a select, shown as "<name> (<level>)" */
function RarityOptions() {
    const { t } = useTranslation();
    return (
        <>
            {RARITY_LEVELS.map(rarity => (
                <option key={rarity} value={rarity}>
                    {t(`rarity${rarity}`)}
                </option>
            ))}
        </>
    );
}

export default RarityOptions;
