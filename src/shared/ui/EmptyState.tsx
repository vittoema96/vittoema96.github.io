import React from 'react';
import './ListRow.css';

/** Muted line shown when a list has nothing to show. */
function EmptyState({ children }: Readonly<{ children: React.ReactNode }>) {
    return <p className="empty-state">{children}</p>;
}

export default EmptyState;
