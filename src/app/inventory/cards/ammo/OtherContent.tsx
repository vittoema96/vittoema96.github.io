import { useTranslation } from 'react-i18next'
import { CharacterItem, CustomItem } from '@/features/character/model/types.ts';
import { allItems, weapon } from '@/data';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import { getRareBookPerk } from '@/features/character/save/inventoryOps.ts';
import React from 'react';


function OtherContent({ characterItem, actionButtons }: Readonly<{
    characterItem: CharacterItem | CustomItem;
    actionButtons?: React.ReactNode;
}>) {
    const { t } = useTranslation()
    const { character } = useCharacter()

    let itemData
    let description
    if("id" in characterItem) {
        itemData = allItems[characterItem.id]
        description = t(characterItem.id+"Description")
    } else {
        itemData = characterItem
        description = characterItem.description ?? t('noDescription')
    }

    if (itemData?.TYPE === "ammo") {
        const weapons = Object.values(weapon).filter(w => w.AMMO_TYPE === itemData.ID)
        description = t("ammoUsedBy") + ":\n" + weapons.map(w => t(w.ID)).join(', ')
    }

    // Magazines and rare books: what reading them grants (rules text, not automated yet)
    const effectSections: { label: string; text: string }[] = []
    if ("id" in characterItem && itemData?.TYPE === "other") {
        if (itemData.CATEGORY === "magazine") {
            effectSections.push({ label: t("magazinePerkTemporary"), text: t(characterItem.id + "Effect", { defaultValue: '' }) })
            effectSections.push({ label: t("magazinePerkLearned"), text: t(characterItem.id + "Learned", { defaultValue: '' }) })
        } else if (itemData.CATEGORY === "rareBook") {
            // The perk itself lives in perks.csv, flagged rarePerk
            const perkId = getRareBookPerk(characterItem.id)
            if (perkId) {
                const unlocked = character.unlockedRarePerks.includes(perkId)
                    ? `\n${t("rareBookAlreadyUnlocked")}`
                    : ''
                effectSections.push({ label: t("rareBookPerk"), text: `${t(perkId)}\n${t(perkId + "Description")}${unlocked}` })
            }
        }
    }

    return (
        <section
            className={`card-description-overlay__content${actionButtons ? ' other-card--with-actions' : ''}`}
            style={{padding: "1rem"}}
        >
            <div className="card-description-overlay__text">
                <p>{description}</p>
                {effectSections.filter(section => section.text).map(section => (
                    <p key={section.label} style={{ marginTop: "0.75rem" }}>
                        <strong>{section.label}:</strong> {section.text}
                    </p>
                ))}
            </div>
            {/* Action buttons on the right, like weapon and apparel cards */}
            {actionButtons && <div className="other-card__actions">{actionButtons}</div>}
        </section>
    )
}

export default OtherContent
