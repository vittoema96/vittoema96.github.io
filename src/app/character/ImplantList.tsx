import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import './ImplantList.css';
import AddRowButton from '@/shared/ui/AddRowButton.tsx';
import { Field, FormGrid } from '@/shared/ui/Field.tsx';
import TraitPerkItem from '@/app/feats/TraitPerkItem.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { getMaxSpecialValues } from '@/features/character/calculations/special.ts';
import { getImplantBlock } from '@/features/character/implants.ts';
import { IMPLANTS, type ImplantId } from '@/features/character/model/implants.ts';

/**
 * STAT tab, edit mode: installed implants, [allocated END - 4] at most. Adding one opens the add
 * popup (install for free, or buy through the barter popup).
 */
function ImplantList() {
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();
    const { showAddItemPopup } = usePopup();

    const installed = character.implants;
    const max = character.maxImplants;
    // Nothing to show to characters who cannot have implants and have none
    if (max === 0 && installed.length === 0) {
        return null;
    }

    const removeImplant = (id: ImplantId) => {
        updateCharacter(prev => ({ implants: prev.implants.filter(implant => implant !== id) }));
    };

    return (
        <div>
            <SectionHeader
                title={
                    <>
                        {t('implants')}{' '}
                        <span className={installed.length > max ? 'text-failure' : undefined}>
                            {installed.length}/{max}
                        </span>
                    </>
                }
                actions={<span className="implant-homebrew">{t('homebrew')}</span>}
            />
            <div className="list">
                {installed.map(id => (
                    <TraitPerkItem key={id} id={id} onDeleteAll={() => removeImplant(id)} />
                ))}
                {installed.length < max && (
                    <AddRowButton
                        label={t('addImplant')}
                        onClick={() => showAddItemPopup({ itemType: 'implant' })}
                    />
                )}
            </div>
        </div>
    );
}

export default ImplantList;

/** Body of the add popup for implants: confirm installs it for free, buy opens the barter popup. */
export function AddImplantContent({
    setIsFormValid,
    setOnConfirmCallback,
    setOnBuyCallback,
}: Readonly<{
    setIsFormValid: (valid: boolean) => void;
    setOnConfirmCallback: (callback: () => void) => void;
    setOnBuyCallback: (callback: (() => void) | null) => void;
}>) {
    const { t } = useTranslation();
    const { character, updateCharacter } = useCharacter();
    const { showTradeItemPopup } = usePopup();

    const offers = useMemo(() => {
        const maxSpecial = getMaxSpecialValues(character.origin, character.perks, character.traits);
        return IMPLANTS.filter(implant => !character.implants.includes(implant.id)).map(
            implant => ({ implant, block: getImplantBlock(implant, character, maxSpecial) }),
        );
    }, [character]);

    const [selectedId, setSelectedId] = useState<ImplantId | undefined>(
        () => offers.find(offer => !offer.block)?.implant.id,
    );
    const selected = offers.find(offer => offer.implant.id === selectedId);
    const canAdd = !!selected && !selected.block;

    useEffect(() => {
        setIsFormValid(canAdd);
        if (!canAdd || !selectedId) {
            setOnBuyCallback(null);
            return;
        }
        setOnConfirmCallback(() => () => {
            updateCharacter(prev =>
                prev.implants.includes(selectedId)
                    ? {}
                    : { implants: [...prev.implants, selectedId] },
            );
        });
        setOnBuyCallback(() => () => showTradeItemPopup({ implant: selectedId }));
    }, [
        canAdd,
        selectedId,
        setIsFormValid,
        setOnBuyCallback,
        setOnConfirmCallback,
        showTradeItemPopup,
        updateCharacter,
    ]);

    return (
        <>
            <FormGrid>
                <Field label={t('implant')} htmlFor="add-implant-pick">
                    <select
                        id="add-implant-pick"
                        value={selectedId ?? ''}
                        onChange={e => setSelectedId(e.target.value as ImplantId)}
                    >
                        {offers.map(({ implant, block }) => (
                            <option key={implant.id} value={implant.id} disabled={!!block}>
                                {t(implant.id)}
                            </option>
                        ))}
                    </select>
                </Field>
            </FormGrid>
            {selected && (
                <p className="no-margin">
                    {t(`${selected.implant.id}Description`)}
                    {selected.block && (
                        <>
                            <br />
                            <span className="text-failure">
                                {t(`implantBlock_${selected.block}`)}
                            </span>
                        </>
                    )}
                </p>
            )}
        </>
    );
}
