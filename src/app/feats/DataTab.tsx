import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next'
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import TraitList from '@/app/feats/TraitList.tsx';
import PerkList from '@/app/feats/PerkList.tsx';
import useInputNumberState from '@/shared/hooks/useInputNumberState.ts';
import { originDefinitions } from '@/features/character/origins/registry';
import type { OriginId } from '@/features/character/origins/types';
import DialogPortal from '@/shared/ui/DialogPortal.tsx';
import { useDialog } from '@/shared/hooks/useDialog.ts';
import { useSubTab } from '@/shared/hooks/useSubTab.ts';
import { sortByLocalizedLabel } from '@/shared/utils/sorting.ts';
import ActionsList from '@/app/feats/ActionsList.tsx';



export default function DataTab() {
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();
    const [activeSubTab, selectSubTab] = useSubTab<'character' | 'actions'>('character');
    const [ levelInput, setLevelInput ] = useInputNumberState(character.level);

    const [ background, setBackground ] = useState(character.background ?? '');
    const [ isBackgroundOpen, setIsBackgroundOpen ] = useState(false);

    const backgroundDialogRef = useRef<HTMLDialogElement>(null);
    const { closeWithAnimation } = useDialog(backgroundDialogRef, () => setIsBackgroundOpen(false));
    // Meltdown functions
    useEffect(() => {
        if (isBackgroundOpen && backgroundDialogRef.current) {
            backgroundDialogRef.current.showModal();
        } else if (!isBackgroundOpen && backgroundDialogRef.current) {
            backgroundDialogRef.current.close();
        }
    }, [isBackgroundOpen]);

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
            <nav aria-label={t('dataSections')}>
                <button
                    className={`subTab-button ${activeSubTab === 'character' ? 'active' : ''}`}
                    onClick={() => selectSubTab('character')}
                >
                    {t('characterData').toUpperCase()}
                </button>
                <button
                    className={`subTab-button ${activeSubTab === 'actions' ? 'active' : ''}`}
                    onClick={() => selectSubTab('actions')}
                >
                    {t('actions').toUpperCase()}
                </button>
            </nav>

            {activeSubTab === 'actions' ? (
                <ActionsList />
            ) : (
                <>
            {/* Character Name */}
            <div className="row l-distributed l-firstSmall">
                <label className="h2" htmlFor="pg_name">
                    {t('name')}:
                </label>
                <input
                    id="pg_name"
                    type="text"
                    placeholder={t('namePlaceholder')}
                    value={character.name || ''}
                    onChange={e => updateCharacter({ name: e.target.value })}
                />
            </div>

            {/* Character Level */}
            <div className="row l-distributed l-firstSmall">
                <label className="h4" htmlFor="level">
                    {t('level')}:
                </label>
                <input
                    id="level"
                    type="number"
                    min="1"
                    step="1"
                    value={levelInput}
                    onChange={handleLevelChange}
                    onBlur={handleLevelBlur}
                />
            </div>

            {/* Character Origin */}
            <div className="row l-distributed l-firstSmall">
                <label className="h4" htmlFor="origin">
                    {t('origin')}:
                </label>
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
                    {sortByLocalizedLabel(
                        originDefinitions.filter(origin => origin.id),
                        t,
                        origin => origin.id!,
                    ).map(
                        origin =>
                            origin.id && (
                                <option key={origin.id} value={origin.id}>
                                    {t(origin.id)}
                                </option>
                            ),
                    )}
                </select>
            </div>

            {/* Character Background */}
            <div className="row l-distributed l-firstSmall">
                <label className="h4" htmlFor="character-background">
                    Background:
                </label>
                <textarea
                    id="character-background"
                    rows={7}
                    placeholder={t('backgroundPlaceholder')}
                    value={character.background || ''}
                    onClick={handleOpenBackground}
                    onChange={e => updateCharacter({ background: e.target.value })}
                />
            </div>

            { isBackgroundOpen && (
                <DialogPortal>
                    <dialog
                        ref={backgroundDialogRef}
                        style={{
                            height: '85%',
                            width: '95%',
                        }}
                    >
                        <textarea
                            id="character-background"
                            style={{ flex: 1, fontSize: "1rem" }}
                            placeholder={t('backgroundPlaceholder')}
                            value={background || ''}
                            onFocus={() => setIsBackgroundOpen(true)}
                            onClick={() => setIsBackgroundOpen(true)}
                            onChange={e => setBackground(e.target.value)}
                        />
                        <footer>
                            <button
                                    className="confirmButton"
                                    onClick={() =>
                                        closeWithAnimation(
                                            () => updateCharacter({ background }),
                                            'confirm',
                                        )
                                    }
                                    disabled={ (character.background || '') === (background || '')}
                                >
                                {t("save")}
                            </button>
                            <button
                                className="closeButton"
                                onClick={() => closeWithAnimation()}
                            >
                                {t('close')}
                            </button>
                        </footer>
                    </dialog>
                </DialogPortal>
            )}

            <TraitList />
            <br />
            <PerkList />
                </>
            )}
        </section>
    );
}
