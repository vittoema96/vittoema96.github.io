import { useTranslation } from 'react-i18next';
import { useSubTab } from '@/shared/hooks/useSubTab.ts';
import SubTabs from '@/shared/ui/SubTabs.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import PartyPanel from '@/app/party/PartyPanel.tsx';
import SystemSettings from '@/app/settings/SystemSettings.tsx';
import { announceLeaveFromSlot } from '@/features/party/groupLeaves.ts';
import { fromImportFile, toExportFile } from '@/features/character/save/characterFile.ts';
import type { QuarantinedSave } from '@/features/character/save/slotRepository.ts';
import Button, { buttonClassName } from '@/shared/ui/Button.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import { useOverseerStore } from '@/app/overseer/useOverseerStore.ts';

const SUBTABS = ['characters', 'system', 'party'] as const;

type SettingsSubTab = (typeof SUBTABS)[number];

function SettingsTab() {
    const [activeSubTab, selectSubTab] = useSubTab<SettingsSubTab>('characters');
    const { t } = useTranslation();

    const { showAlert, showConfirm } = usePopup();
    const openOverseer = useOverseerStore(state => state.open);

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
        const characterName = slot?.name || `Slot ${slotIndex + 1}`;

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
                                                ? t('unreadableSaveAllSlots')
                                                : t('unreadableSaveSlot', { slot: entry.slot + 1 })}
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

                    {/* Character Slots Management */}
                    <div className="list">
                        {slots.map((slot, index) => (
                            <ListRow
                                key={index}
                                selected={activeSlot === index}
                                selectRole="radio"
                                onSelect={() => setActiveSlot(index)}
                                lead={
                                    <input
                                        type="radio"
                                        name="activeCharacter"
                                        checked={activeSlot === index}
                                        onChange={() => setActiveSlot(index)}
                                        tabIndex={-1}
                                        aria-hidden="true"
                                    />
                                }
                                title={
                                    !slot
                                        ? `--- ${t('emptySlot')} ---`
                                        : (slot.name ?? t('partyUnnamed'))
                                }
                                subtitle={
                                    slot &&
                                    [
                                        slot.origin ? t(slot.origin) : '',
                                        `${t('partyLevelShort')} ${slot.level}`,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')
                                }
                                trailing={
                                    <>
                                        {slot && (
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
                                            </>
                                        )}
                                        <label
                                            htmlFor={`import-slot-${index}`}
                                            className={buttonClassName({
                                                square: true,
                                                className: 'buttonlike',
                                            })}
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
                                                    handleImportToSlot(index, file);
                                                }
                                                e.target.value = '';
                                            }}
                                        />
                                    </>
                                }
                            />
                        ))}
                    </div>

                    <hr />
                    <ListRow
                        lead={<i className="fas fa-terminal" aria-hidden="true" />}
                        title={t('overseerTerminal')}
                        subtitle={t('overseerTerminalHint')}
                        trailing={
                            <Button variant="primary" onClick={openOverseer}>
                                {t('overseerOpen')}
                            </Button>
                        }
                    />
                </>
            )}

            {activeSubTab === 'system' && <SystemSettings />}

            {activeSubTab === 'party' && <PartyPanel />}
        </section>
    );
}

export default SettingsTab;

function downloadJson(fileName: string, json: string) {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
