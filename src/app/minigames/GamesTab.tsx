import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import BlackjackPopup from '@/app/minigames/BlackjackPopup.tsx';
import GamblingPopup, { HomebrewGamblingPopup } from '@/app/minigames/GamblingPopup.tsx';
import TradeRoutesPopup from '@/app/minigames/TradeRoutesPopup.tsx';
import ScavDashPopup from '@/app/minigames/ScavDashPopup.tsx';
import SkySentryPopup from '@/app/minigames/SkySentryPopup.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';
import './minigames.css';

type GameEntry = { id: string; icon: string; popup: ComponentType<{ onClose: () => void }> };

/**
 * DATA → GAMES, in three sections: gambling rolls (Luck + skill tests and d20 bets, tabletop
 * rules), real card games at the table, and the holotape games.
 */
const SECTIONS: readonly { id: string; title: string; games: readonly GameEntry[] }[] = [
    {
        id: 'rolls',
        title: 'gamesRolls',
        games: [
            { id: 'gamesTtrpg', icon: 'fa-dice-d20', popup: GamblingPopup },
            { id: 'gamesHomebrew', icon: 'fa-dice', popup: HomebrewGamblingPopup },
        ],
    },
    {
        id: 'table',
        title: 'gamesTable',
        games: [
            { id: 'gamesBlackjack', icon: 'fa-clone', popup: BlackjackPopup },
            { id: 'gamesTradeRoutes', icon: 'fa-caravan', popup: TradeRoutesPopup },
        ],
    },
    {
        id: 'holotapes',
        title: 'gamesHolotapes',
        games: [
            { id: 'scavDash', icon: 'fa-compact-disc', popup: ScavDashPopup },
            { id: 'skySentry', icon: 'fa-compact-disc', popup: SkySentryPopup },
        ],
    },
];

function GamesTab() {
    const { t } = useTranslation();
    const { open } = usePopup();

    return (
        <div className="stack">
            {SECTIONS.map(section => (
                <section key={section.id} aria-labelledby={`games-${section.id}-heading`}>
                    <SectionHeader
                        level="sub"
                        id={`games-${section.id}-heading`}
                        title={t(section.title)}
                    />
                    <div className="list">
                        {section.games.map(game => (
                            // The whole row opens the game; the description is shown in full
                            <ListRow
                                key={game.id}
                                className="game-row"
                                lead={
                                    <i
                                        className={`fas ${game.icon} game-row__icon`}
                                        aria-hidden="true"
                                    />
                                }
                                title={t(game.id)}
                                subtitle={t(`${game.id}Description`)}
                                onSelect={() => open(game.popup, {})}
                            />
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}

export default GamesTab;
