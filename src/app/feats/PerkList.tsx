import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { useMemo, useState } from 'react';
import TraitPerkItem from '@/app/feats/TraitPerkItem.tsx';
import TraitPerkSelector from '@/app/feats/TraitPerkSelector.tsx';
import { PerkSelectionPopup } from '@/app/feats/FeatSelectionPopup.tsx';

import { PerkId } from '@/features/character/feats/perks.ts';
import { getPerkSlotCount } from '@/features/character/feats/rules';
import { hasPerkImplementation } from '@/features/character/feats/registry';
import { useFeatManualActions } from '@/app/character/useFeatManualActions.ts';

function PerkList() {
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();
    const getActionButton = useFeatManualActions();
    const numberOfPerks = getPerkSlotCount(
        character.level,
        character.perks,
        character.traits,
        character.origin,
    );

    // One row per perk, with how many times it is taken (rank)
    const perkRanks = useMemo(() => {
        const ranks = new Map<PerkId, number>();
        for (const perkId of character.perks) {
            ranks.set(perkId, (ranks.get(perkId) ?? 0) + 1);
        }
        return [...ranks.entries()];
    }, [character.perks]);

    // Every taken perk uses one slot, so the free slots are the remaining ones
    const freeSlots = Math.max(0, numberOfPerks - character.perks.length);

    const addPerk = (perkId: PerkId) => {
        updateCharacter(prev => ({ perks: [...prev.perks, perkId] }));
    };

    // Removes a single copy (the last one taken)
    const removeOnePerk = (perkId: PerkId) => {
        updateCharacter(prev => {
            const index = prev.perks.lastIndexOf(perkId);
            return { perks: prev.perks.filter((_, i) => i !== index) };
        });
    };

    // Removes every copy of the perk
    const removeAllPerks = (perkId: PerkId) => {
        updateCharacter(prev => ({ perks: prev.perks.filter(perk => perk !== perkId) }));
    };

    const [isBrowsing, setIsBrowsing] = useState(false);

    return (
        <div className="u-mt-xl">
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <label className="u-mb-l u-block" style={{ fontSize: '2rem' }}>
                    {t('perks')}
                </label>
                {/* Opens the list of perks available now, without selecting anything */}
                <button
                    style={{ flexShrink: 0 }}
                    onClick={() => setIsBrowsing(true)}
                    title={t('perks')}
                >
                    <i className="fas fa-list fa-lg" />
                </button>
            </div>

            <div className="stack no-gap">
                {perkRanks.map(([perkId, rank]) => (
                    <TraitPerkItem
                        key={perkId}
                        id={perkId}
                        rank={rank}
                        isFixed={false}
                        isImplemented={hasPerkImplementation(perkId)}
                        onDeleteOne={() => removeOnePerk(perkId)}
                        onDeleteAll={() => removeAllPerks(perkId)}
                        actionButton={getActionButton(perkId)}
                    />
                ))}

                {Array.from({ length: freeSlots }, (_, index) => (
                    <TraitPerkSelector
                        key={`free-${index}`}
                        type="perk"
                        onSelect={perkId => addPerk(perkId as PerkId)}
                    />
                ))}
            </div>

            {isBrowsing && (
                <PerkSelectionPopup prev={undefined} onClose={() => setIsBrowsing(false)} />
            )}
        </div>
    );
}

export default PerkList;
