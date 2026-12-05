import type { TextSection } from '@/app/inventory/cards/itemView.ts';

/**
 * Text-only card body for ammo, misc items, magazines, rare books and custom items.
 */
function OtherContent({ sections }: Readonly<{ sections: TextSection[] }>) {
    return (
        <div className="item-card__text">
            {sections.map(section => (
                <p key={section.label ?? ''}>
                    {section.label && <strong>{section.label}: </strong>}
                    {section.text}
                </p>
            ))}
        </div>
    );
}

export default OtherContent;
