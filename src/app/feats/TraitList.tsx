import { useTranslation } from 'react-i18next';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useMemo, useState } from 'react';
import TraitPerkItem from '@/app/feats/TraitPerkItem.tsx';
import TraitPerkSelector from '@/app/feats/TraitPerkSelector.tsx';
import { TraitSelectionPopup } from '@/app/feats/FeatSelectionPopup.tsx';
import { useFeatManualActions } from '@/app/character/useFeatManualActions.ts';

import { traits } from '@/data';
import { TraitId } from '@/features/character/feats/traits.ts';
import { hasTraitImplementation } from '@/features/character/feats/registry';

function TraitList() {
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();
    const getActionButton = useFeatManualActions();
    const traitSlotsCount = character.origin.numberOfTraits;

    // Calculate fixed traits from database where FIXED === true AND ORIGINS includes current origin
    const fixedTraits = useMemo(
        () =>
            Object.values(traits)
                .filter(trait => trait.FIXED && trait.ORIGINS.includes(character.origin.id))
                .map(trait => trait.ID),
        [character.origin.id],
    );

    // Fixed traits named "Group: Part" (IDs trait<Group>_<part>) are listed under their group
    const fixedGroups = useMemo(() => {
        const groups: { key: string | undefined; ids: TraitId[] }[] = [];
        for (const traitId of fixedTraits) {
            const key = traitId.includes('_') ? traitId.split('_')[0] : undefined;
            const group = key ? groups.find(g => g.key === key) : undefined;
            if (group) {
                group.ids.push(traitId);
            } else {
                groups.push({ key, ids: [traitId] });
            }
        }
        return groups;
    }, [fixedTraits]);

    // Selectable traits (fixed ones are not stored in the slots), with how many times each is taken
    const selectableRanks = useMemo(() => {
        const ranks = new Map<TraitId, number>();
        for (const traitId of character.traits) {
            if (fixedTraits.includes(traitId)) {
                continue;
            }
            ranks.set(traitId, (ranks.get(traitId) ?? 0) + 1);
        }
        return [...ranks.entries()];
    }, [character.traits, fixedTraits]);

    const [isBrowsing, setIsBrowsing] = useState(false);

    // Don't render if no trait slots AND no fixed traits
    if (traitSlotsCount === 0 && fixedTraits.length === 0) {
        return null;
    }

    const selectableCount = selectableRanks.reduce((sum, [, rank]) => sum + rank, 0);
    const freeSlots = Math.max(0, traitSlotsCount - selectableCount);

    const addTrait = (traitId: TraitId) => {
        updateCharacter(prev => ({ traits: [...prev.traits, traitId] }));
    };

    // Removes a single copy (the last one taken)
    const removeOneTrait = (traitId: TraitId) => {
        updateCharacter(prev => {
            const index = prev.traits.lastIndexOf(traitId);
            return { traits: prev.traits.filter((_, i) => i !== index) };
        });
    };

    // Removes every copy of the trait
    const removeAllTraits = (traitId: TraitId) => {
        updateCharacter(prev => ({ traits: prev.traits.filter(trait => trait !== traitId) }));
    };

    return (
        <div>
            <SectionHeader
                title={t('traits')}
                actions={
                    // Opens the list available now, without selecting anything
                    <IconButton
                        icon="fas fa-list"
                        label={t('traits')}
                        onClick={() => setIsBrowsing(true)}
                    />
                }
            />

            <div className="list">
                {/* Fixed Traits - displayed first; the parts of an origin trait under one heading */}
                {fixedGroups.map(group => {
                    const renderTrait = (traitId: TraitId, label?: string) => (
                        <TraitPerkItem
                            key={traitId}
                            id={traitId}
                            label={label}
                            isFixed={true}
                            isImplemented={hasTraitImplementation(traitId)}
                            actionButton={getActionButton(traitId)}
                        />
                    );
                    if (!group.key || group.ids.length === 1) {
                        return renderTrait(group.ids[0]!);
                    }
                    return (
                        <div key={group.key} className="trait-group">
                            <ListRow className="trait-group__header" title={t(group.key)} />
                            {group.ids.map(traitId => renderTrait(traitId, partName(t(traitId))))}
                        </div>
                    );
                })}

                {/* Selectable Traits */}
                {selectableRanks.map(([traitId, rank]) => (
                    <TraitPerkItem
                        key={traitId}
                        id={traitId}
                        rank={rank}
                        isFixed={false}
                        isImplemented={hasTraitImplementation(traitId)}
                        onDeleteOne={() => removeOneTrait(traitId)}
                        onDeleteAll={() => removeAllTraits(traitId)}
                        actionButton={getActionButton(traitId)}
                    />
                ))}

                {Array.from({ length: freeSlots }, (_, index) => (
                    <TraitPerkSelector
                        key={`free-${index}`}
                        type="trait"
                        onSelect={traitId => addTrait(traitId as TraitId)}
                    />
                ))}
            </div>

            {isBrowsing && (
                <TraitSelectionPopup prev={undefined} onClose={() => setIsBrowsing(false)} />
            )}
        </div>
    );
}

export default TraitList;

/** "Robot Mister Handy: Mobilità" → "Mobilità" (the text after the last ": ") */
function partName(fullName: string): string {
    return fullName.split(': ').at(-1) ?? fullName;
}
