import React from 'react';
import './SectionHeader.css';

interface SectionHeaderProps {
    title: React.ReactNode;
    /** Buttons on the right, on the title's baseline */
    actions?: React.ReactNode | undefined;
    /** section: tab sections (Skills, Perks); sub: smaller titles inside a section */
    level?: 'section' | 'sub' | undefined;
    id?: string | undefined;
}

function SectionHeader({ title, actions, level = 'section', id }: Readonly<SectionHeaderProps>) {
    const Heading = level === 'section' ? 'h2' : 'h3';
    return (
        <div className={`section-header section-header--${level}`}>
            <Heading id={id} className="section-header__title">
                {title}
            </Heading>
            {actions && <div className="section-header__actions">{actions}</div>}
        </div>
    );
}

export default SectionHeader;
