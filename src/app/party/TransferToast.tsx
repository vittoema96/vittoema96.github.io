import { useTranslation } from 'react-i18next';
import type { TransferItem } from '@/features/character/save/inventoryOps.ts';
import { getDisplayName } from '@/features/item/display.ts';

/** One item sent to, or received from, a party member. */
export type TransferLogEntry = {
    direction: 'sent' | 'received';
    /** The other member's name (empty when they have none). */
    person: string;
    item: TransferItem;
};

type Grouped = Map<string, Map<string, number>>;

/** person → item name → quantity, keeping the order in which they first appeared. */
function group(entries: TransferLogEntry[], name: (item: TransferItem) => string): Grouped {
    const byPerson: Grouped = new Map();
    for (const { person, item } of entries) {
        const items = byPerson.get(person) ?? new Map<string, number>();
        const itemName = name(item);
        items.set(itemName, (items.get(itemName) ?? 0) + item.quantity);
        byPerson.set(person, items);
    }
    return byPerson;
}

/** Content of the toast that lists every item sent and received while it stays open. */
function TransferToast({ entries }: Readonly<{ entries: TransferLogEntry[] }>) {
    const { t } = useTranslation();
    const name = (item: TransferItem) => getDisplayName(item, t);
    const sections = (['received', 'sent'] as const)
        .map(direction => {
            const list = entries.filter(entry => entry.direction === direction);
            return {
                direction,
                total: list.reduce((sum, entry) => sum + entry.item.quantity, 0),
                byPerson: group(list, name),
            };
        })
        .filter(section => section.total > 0);

    return (
        <div className="transfer-toast">
            {sections.map(({ direction, total, byPerson }) => (
                <section key={direction}>
                    <strong>
                        {t(direction === 'received' ? 'partyItemsReceived' : 'partyItemsSent', {
                            count: total,
                        })}
                    </strong>
                    <ul>
                        {[...byPerson].map(([person, items]) => (
                            <li key={person}>
                                {t(direction === 'received' ? 'partyFrom' : 'partyTo', {
                                    name: person || t('partyUnnamed'),
                                })}
                                <ul>
                                    {[...items].map(([itemName, count]) => (
                                        <li key={itemName}>
                                            {count}× {itemName}
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}

export default TransferToast;
