import { useTranslation } from 'react-i18next';
import { useSubTab } from '@/shared/hooks/useSubTab.ts';
import SubTabs from '@/shared/ui/SubTabs.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { SoundManager } from '@/services/SoundManager.ts';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import PartyPanel from '@/app/party/PartyPanel.tsx';
import SystemSettings from '@/app/settings/SystemSettings.tsx';
import { announceLeaveFromSlot } from '@/features/party/groupLeaves.ts';
import { fromImportFile, toExportFile } from '@/features/character/save/characterFile.ts';
import { downloadJson } from '@/shared/utils/download.ts';
import { getNewSlot, type QuarantinedSave } from '@/features/character/save/slotRepository.ts';
import { getNewGmSlot } from '@/features/overseer/overseerStorage.ts';
import { buttonClassName } from '@/shared/ui/Button.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import { useOverseerStore } from '@/app/overseer/useOverseerStore.ts';
import { formatPartyCode, OVERSEER_ORIGIN } from '@/features/party/partyPool.ts';
import type { ReactNode } from 'react';
import { nextNumberedName } from '@/shared/utils/strings.ts';

const SUBTABS = ['characters', 'system', 'party'] as const;

type SettingsSubTab = (typeof SUBTABS)[number];

/**
 * Settings. In the Overseer console the party subtab shows `overseerParty` instead of the
 * character's party; the character list (with the GM slots) is the same in both.
 */
function SettingsTab({ overseerParty }: Readonly<{ overseerParty?: ReactNode }>) {
    const [activeSubTab, selectSubTab] = useSubTab<SettingsSubTab>('characters');
    const { t } = useTranslation();

    const { showAlert, showConfirm } = usePopup();
    const activeGm = useOverseerStore(state => state.activeGm);
    const gmSlots = useOverseerStore(state => state.slots);
    const openGm = useOverseerStore(state => state.openGm);
    const exitGm = useOverseerStore(state => state.exitGm);

    // Switching to a character leaves the GM console and plays the selection sound
    const chooseCharacter = (index: number, name?: string) => {
        exitGm();
        setActiveSlot(index, name);
        SoundManager.play('itemSelect');
    };
    const deleteGm = useOverseerStore(state => state.deleteGm);

    // Read clean store actions and state from Context
    const {
        setActiveSlot,
        activeSlot,
        slots,
        deleteSlot,
        importSlot,
        quarantined,
        removeQuarantined,
    } = useCharacter();

    /** Delete a character from a slot using Zustand store action */
    const handleDeleteSlot = (slotIndex: number) => {
        const slot = slots[slotIndex];
        const characterName = slot?.name || t('partyUnnamed');

        showConfirm(
            `${t('confirmDeleteCharacter')}\n${t('name')}: ${characterName}`,
            () => {
                // A deleted character must not stay listed as a group member.
                if (slot) {
                    void announceLeaveFromSlot(slot);
                }
                deleteSlot(slotIndex);
            },
            { danger: true },
        );
    };

    /** Empties a GM slot; a party it belongs to is left first */
    const handleDeleteGm = (index: number) => {
        const gm = gmSlots[index];
        if (!gm) {
            return;
        }
        showConfirm(
            `${t('confirmDeleteGmContext')}\n${t('overseer')} ${index + 1}`,
            () => {
                if (gm.partyCode) {
                    void announceLeaveFromSlot({
                        partyCode: gm.partyCode,
                        memberId: gm.memberId,
                        origin: OVERSEER_ORIGIN,
                        groupPA: gm.groupPA,
                    });
                }
                deleteGm(index);
            },
            { danger: true },
        );
    };

    /** Export a character from a specific slot */
    const handleExportSlot = (slotIndex: number) => {
        const character = slots[slotIndex];
        if (!character) {
            showAlert(t('noCharacterInSlot'));
            return;
        }
        const { fileName, json } = toExportFile(character);
        downloadJson(fileName, json);
    };

    /** Import a character to a specific slot */
    const handleImportToSlot = (slotIndex: number, file: File) => {
        file.text()
            .then(text => {
                importSlot(slotIndex, fromImportFile(text));
                showAlert(t('characterImportSuccess'));
            })
            .catch(err => {
                showAlert(`${t('importFailed')}: ${err.message}`);
            });
    };

    const newSlot = getNewSlot(slots);
    const newGmSlot = getNewGmSlot(gmSlots);

    /** Saves the original data of an unreadable save, exactly as it was stored. */
    const handleExportQuarantined = (entry: QuarantinedSave) => {
        downloadJson(`unreadable_save_${entry.quarantinedAt.split('T')[0]}.json`, entry.raw);
    };

    const handleDeleteQuarantined = (entry: QuarantinedSave) => {
        showConfirm(t('confirmDeleteUnreadableSave'), () => removeQuarantined(entry.key), {
            danger: true,
        });
    };

    return (
        <section className="tabContent">
            <SubTabs
                tabs={SUBTABS.map(id => ({ id, label: t(id) }))}
                active={activeSubTab}
                onSelect={selectSubTab}
            />

            {activeSubTab === 'characters' && (
                <>
                    {quarantined.length > 0 && (
                        <fieldset className="stack">
                            <legend>{t('unreadableSaves')}</legend>
                            <span className="h5">{t('unreadableSavesInfo')}</span>
                            {quarantined.map(entry => (
                                <div key={entry.key} className="row">
                                    <div className="stack no-gap u-flex-grow">
                                        <span className="h4">
                                            {entry.slot === null
                                                ? t('unreadableSaveAll')
                                                : getSavedName(entry.raw) || t('partyUnnamed')}
                                        </span>
                                        <span className="h5">
                                            {new Date(entry.quarantinedAt).toLocaleString()}
                                        </span>
                                        <span className="h5">{entry.reason}</span>
                                    </div>
                                    <IconButton
                                        icon="fas fa-download"
                                        label={t('export')}
                                        onClick={() => handleExportQuarantined(entry)}
                                    />
                                    <IconButton
                                        variant="danger"
                                        icon="fas fa-trash"
                                        label={t('delete')}
                                        onClick={() => handleDeleteQuarantined(entry)}
                                    />
                                </div>
                            ))}
                        </fieldset>
                    )}

                    {/* Characters, then one row for a new one (a slot is added once it is used) */}
                    <div className="list">
                        {slots.map((slot, index) => (
                            <ListRow
                                key={index}
                                selected={activeGm === null && activeSlot === index}
                                selectRole="radio"
                                onSelect={() => chooseCharacter(index)}
                                lead={
                                    <input
                                        type="radio"
                                        name="activeCharacter"
                                        checked={activeGm === null && activeSlot === index}
                                        // The click reaches the row's onSelect (no double sound)
                                        readOnly
                                        tabIndex={-1}
                                        aria-hidden="true"
                                    />
                                }
                                title={slot.name || t('partyUnnamed')}
                                subtitle={[
                                    slot.origin ? t(slot.origin) : '',
                                    `${t('partyLevelShort')} ${slot.level}`,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                trailing={
                                    <>
                                        <IconButton
                                            icon="fas fa-download"
                                            label={t('export')}
                                            onClick={() => handleExportSlot(index)}
                                        />
                                        <IconButton
                                            variant="danger"
                                            icon="fas fa-trash"
                                            label={t('delete')}
                                            onClick={() => handleDeleteSlot(index)}
                                        />
                                        <ImportSlotButton
                                            index={index}
                                            onFile={handleImportToSlot}
                                        />
                                    </>
                                }
                            />
                        ))}
                        {newSlot !== -1 && (
                            <ListRow
                                key="new"
                                // A new character opens at once; when another one is unnamed,
                                // it is named "Unnamed (n)" so the two can be told apart
                                onSelect={() =>
                                    chooseCharacter(
                                        newSlot,
                                        nextNumberedName(
                                            slots.map(slot => slot.name),
                                            t('partyUnnamed'),
                                        ),
                                    )
                                }
                                lead={<i className="fas fa-plus" aria-hidden="true" />}
                                title={t('newCharacter')}
                                trailing={
                                    <ImportSlotButton index={newSlot} onFile={handleImportToSlot} />
                                }
                            />
                        )}
                    </div>

                    <SectionHeader level="sub" title={t('overseerSlots')} />
                    <div className="list">
                        {gmSlots.map((gm, index) => (
                            <ListRow
                                key={`gm-${index}`}
                                selected={activeGm === index}
                                selectRole="radio"
                                onSelect={() => openGm(index)}
                                lead={
                                    <input
                                        type="radio"
                                        name="activeGm"
                                        checked={activeGm === index}
                                        // The click reaches the row's onSelect (no double sound)
                                        readOnly
                                        tabIndex={-1}
                                        aria-hidden="true"
                                    />
                                }
                                title={`${t('overseer')} ${index + 1}`}
                                subtitle={gm.partyCode ? formatPartyCode(gm.partyCode) : undefined}
                                trailing={
                                    <IconButton
                                        variant="danger"
                                        icon="fas fa-trash"
                                        label={t('delete')}
                                        onClick={() => handleDeleteGm(index)}
                                    />
                                }
                            />
                        ))}
                        {newGmSlot !== -1 && (
                            <ListRow
                                key="gm-new"
                                onSelect={() => openGm(newGmSlot)}
                                lead={<i className="fas fa-plus" aria-hidden="true" />}
                                title={t('newOverseer')}
                            />
                        )}
                    </div>
                </>
            )}

            {activeSubTab === 'system' && <SystemSettings />}

            {activeSubTab === 'party' && (overseerParty ?? <PartyPanel />)}
        </section>
    );
}

/** Upload button that imports a character file into slot `index`. */
function ImportSlotButton({
    index,
    onFile,
}: Readonly<{ index: number; onFile: (index: number, file: File) => void }>) {
    const { t } = useTranslation();
    return (
        <>
            <label
                htmlFor={`import-slot-${index}`}
                className={buttonClassName({ square: true, className: 'buttonlike' })}
                title={t('import')}
                aria-label={t('import')}
            >
                <i className="fas fa-upload" aria-hidden="true"></i>
            </label>
            <input
                id={`import-slot-${index}`}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) {
                        onFile(index, file);
                    }
                    e.target.value = '';
                }}
            />
        </>
    );
}

/** The character name in unreadable stored data, when it has one. */
function getSavedName(raw: string): string | undefined {
    try {
        const name = (JSON.parse(raw) as { name?: unknown } | null)?.name;
        return typeof name === 'string' ? name : undefined;
    } catch {
        return undefined;
    }
}

export default SettingsTab;
