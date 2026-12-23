import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import TraitList from '@/app/feats/TraitList.tsx';
import PerkList from '@/app/feats/PerkList.tsx';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import {
    ORIGIN_BOOK,
    ORIGIN_BOOKS,
    ORIGIN_IDS,
    type OriginId,
} from '@/features/character/origins/types.ts';
import BasePopup from '@/shared/ui/BasePopup.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import { useSubTab } from '@/shared/hooks/useSubTab.ts';
import SubTabs from '@/shared/ui/SubTabs.tsx';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import ActionsList from '@/app/feats/ActionsList.tsx';
import GamesTab from '@/app/minigames/GamesTab.tsx';
import CraftingPanel from '@/app/crafting/CraftingPanel.tsx';
import './DataTab.css';

export default function DataTab() {
    const { t } = useTranslation();
    const { character, updateCharacter, readOnly } = useCharacter();
    const [activeSubTab, selectSubTab] = useSubTab<'character' | 'actions' | 'crafting' | 'games'>(
        'character',
    );
    const [levelInput, setLevelInput] = useInputNumberState(character.level);

    const [background, setBackground] = useState(character.background ?? '');
    const [isBackgroundOpen, setIsBackgroundOpen] = useState(false);

    const handleLevelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        // Allow empty string temporarily
        const numValue = Number.parseInt(value);
        if (Number.isNaN(numValue)) {
            setLevelInput('');
            return;
        }

        if (numValue >= 1) {
            setLevelInput(numValue);
            updateCharacter({ level: numValue });
        }
    };

    const handleLevelBlur = () => {
        // On blur, if empty or invalid, restore previous value
        if (!levelInput) {
            setLevelInput(character.level);
        }
    };

    const handleOpenBackground = () => {
        setBackground(character.background ?? '');
        setIsBackgroundOpen(true);
    };

    return (
        <section className="tabContent">
            <SubTabs
                ariaLabel={t('dataSections')}
                tabs={[
                    { id: 'character', label: t('characterData') },
                    { id: 'actions', label: t('actions') },
                    { id: 'crafting', label: t('crafting') },
                    // Games change caps: not on the Overseer's read-only view
                    ...(readOnly ? [] : [{ id: 'games' as const, label: t('games') }]),
                ]}
                active={activeSubTab}
                onSelect={selectSubTab}
            />

            {activeSubTab === 'actions' && <ActionsList />}
            {activeSubTab === 'crafting' && <CraftingPanel />}
            {activeSubTab === 'games' && !readOnly && <GamesTab />}
            {activeSubTab === 'character' && (
                <>
                    <FormGrid>
                        <Field label={t('name')} htmlFor="pg_name">
                            <input
                                id="pg_name"
                                type="text"
                                placeholder={t('namePlaceholder')}
                                value={character.name || ''}
                                onChange={e => updateCharacter({ name: e.target.value })}
                            />
                        </Field>

                        <Field label={t('level')} htmlFor="level">
                            <input
                                id="level"
                                type="number"
                                min="1"
                                step="1"
                                value={levelInput}
                                onChange={handleLevelChange}
                                onBlur={handleLevelBlur}
                            />
                        </Field>

                        <Field label={t('origin')} htmlFor="origin">
                            <select
                                id="origin"
                                value={character.origin.id || ''}
                                onChange={e =>
                                    updateCharacter({
                                        origin: (e.target.value || undefined) as OriginId,
                                    })
                                }
                            >
                                <option value="" disabled>
                                    -
                                </option>
                                {/* One group per manual, the Corebook first */}
                                {ORIGIN_BOOKS.map(book => (
                                    <React.Fragment key={book}>
                                        <hr />
                                        <optgroup label={t(book)}>
                                            {sortByLocalizedLabel(
                                                ORIGIN_IDS.filter(id => ORIGIN_BOOK[id] === book),
                                                t,
                                            ).map(id => (
                                                <option key={id} value={id}>
                                                    {t(id)}
                                                </option>
                                            ))}
                                        </optgroup>
                                    </React.Fragment>
                                ))}
                            </select>
                        </Field>

                        <Field label={t('background')} htmlFor="character-background" alignTop>
                            <textarea
                                id="character-background"
                                rows={7}
                                placeholder={t('backgroundPlaceholder')}
                                value={character.background || ''}
                                onClick={handleOpenBackground}
                                onChange={e => updateCharacter({ background: e.target.value })}
                            />
                        </Field>
                    </FormGrid>

                    {isBackgroundOpen && (
                        <BasePopup
                            title="background"
                            size="wide"
                            confirmLabel="save"
                            confirmDisabled={(character.background || '') === (background || '')}
                            onConfirm={() => updateCharacter({ background })}
                            onClose={() => setIsBackgroundOpen(false)}
                        >
                            <textarea
                                className="data-tab__background-editor"
                                aria-label={t('background')}
                                placeholder={t('backgroundPlaceholder')}
                                value={background || ''}
                                onChange={e => setBackground(e.target.value)}
                            />
                        </BasePopup>
                    )}

                    <TraitList />
                    <PerkList />
                </>
            )}
        </section>
    );
}
