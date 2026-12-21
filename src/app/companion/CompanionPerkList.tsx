import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import TraitPerkItem from '@/app/feats/TraitPerkItem.tsx';
import { CompanionPerkSelectionPopup } from '@/app/feats/FeatSelectionPopup.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import AddRowButton from '@/shared/ui/AddRowButton.tsx';
import { getCompanionPerkSlots } from '@/features/character/companions.ts';
import { updateCompanion } from '@/features/character/save/companion.ts';

/** The companion's perks, as the player's in DATA: one row each, then one "+" per free slot. */
function CompanionPerkList() {
    const { t } = useTranslation();
    const { character, updateCharacter, readOnly } = useCharacter();
    const companion = character.companion!;
    const [isPicking, setIsPicking] = useState(false);

    const perkSlots = getCompanionPerkSlots(character.level);
    const freeSlots = Math.max(0, perkSlots - companion.perks.length);

    const addPerk = (perkId: string) =>
        updateCharacter(
            updateCompanion(companion.type, current => ({ perks: [...current.perks, perkId] })),
        );
    const removePerk = (perkId: string) =>
        updateCharacter(
            updateCompanion(companion.type, current => ({
                perks: current.perks.filter(perk => perk !== perkId),
            })),
        );

    return (
        <div>
            <SectionHeader title={`${t('perks')} (${companion.perks.length}/${perkSlots})`} />
            <div className="list">
                {companion.perks.map(perkId => (
                    <TraitPerkItem
                        key={perkId}
                        id={perkId}
                        // Companion perks have no rules in the app yet: the player applies them
                        isImplemented={false}
                        {...(readOnly ? {} : { onDeleteAll: () => removePerk(perkId) })}
                    />
                ))}
                {!readOnly && freeSlots > 0 && (
                    <AddRowButton label={t('addPerk')} onClick={() => setIsPicking(true)} />
                )}
            </div>

            {isPicking && (
                <CompanionPerkSelectionPopup
                    taken={companion.perks}
                    onSelect={addPerk}
                    onClose={() => setIsPicking(false)}
                />
            )}
        </div>
    );
}

export default CompanionPerkList;
