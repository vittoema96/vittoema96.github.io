import './SubTabs.css';

interface SubTabsProps<T extends string> {
    tabs: readonly { id: T; label: string }[];
    active: T;
    onSelect: (id: T) => void;
    ariaLabel?: string | undefined;
}

/** Pip-Boy sub-tab strip: the active tab is big, its neighbours fade out. */
function SubTabs<T extends string>({
    tabs,
    active,
    onSelect,
    ariaLabel,
}: Readonly<SubTabsProps<T>>) {
    return (
        <nav className="sub-tabs" aria-label={ariaLabel}>
            {tabs.map(tab => (
                <button
                    key={tab.id}
                    type="button"
                    className={`sub-tab${tab.id === active ? ' active' : ''}`}
                    aria-current={tab.id === active ? 'page' : undefined}
                    onClick={() => onSelect(tab.id)}
                >
                    {tab.label.toUpperCase()}
                </button>
            ))}
        </nav>
    );
}

export default SubTabs;
