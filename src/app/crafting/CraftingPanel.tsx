import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePopup } from '@/app/shell/PopupContext.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import {
    CRAFTING_STATIONS,
    type CraftingStation,
    getStationRecipes,
    type Recipe,
} from '@/features/crafting/recipes.ts';
import {
    consumesOnFailure,
    craftItem,
    type CraftingCharacter,
    getRecipeStatus,
    needsGm,
    type RecipeStatus,
} from '@/features/crafting/crafting.ts';
import Button from '@/shared/ui/Button.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import ListRow from '@/shared/ui/ListRow.tsx';
import EmptyState from '@/shared/ui/EmptyState.tsx';
import SectionHeader from '@/shared/ui/SectionHeader.tsx';

type RecipeState = 'ready' | 'missingIngredients' | 'locked';

interface RecipeEntry {
    recipe: Recipe;
    status: RecipeStatus;
    state: RecipeState;
}

const STATES: RecipeState[] = ['ready', 'missingIngredients', 'locked'];

const STATE_ICONS: Record<RecipeState, string> = {
    ready: 'fas fa-circle-check',
    missingIngredients: 'fas fa-box-open',
    locked: 'fas fa-lock',
};

const STATION_ICONS: Record<CraftingStation, string> = {
    stationChemistry: 'fas fa-flask',
    stationCooking: 'fas fa-utensils',
    stationNone: 'fas fa-campground',
    stationWeapons: 'fas fa-gun',
    stationArmor: 'fas fa-shield-halved',
    stationPowerArmor: 'fas fa-user-shield',
    stationRobot: 'fas fa-robot',
};

function getState(status: RecipeStatus): RecipeState {
    if (!status.known) {
        return 'locked';
    }
    return status.hasIngredients ? 'ready' : 'missingIngredients';
}

/** Lists longer than this get a search box. */
const SEARCH_FROM = 10;

/**
 * DATA → Crafting: the workbenches, then the recipes of the chosen one, then what the selected
 * recipe needs. Workbenches without recipes are shown disabled. The Overseer's read-only view
 * browses the recipes without crafting.
 */
function CraftingPanel() {
    const { t } = useTranslation();
    const { character, rawCharacter } = useCharacter();
    const [station, setStation] = useState<CraftingStation>();

    const crafter: CraftingCharacter = useMemo(
        () => ({ skills: character.skills, perks: character.perks, items: rawCharacter.items }),
        [character.skills, character.perks, rawCharacter.items],
    );

    if (station) {
        return (
            <StationRecipes
                station={station}
                crafter={crafter}
                onBack={() => setStation(undefined)}
            />
        );
    }

    return (
        <div className="stack crafting">
            {CRAFTING_STATIONS.map(entry => {
                const recipes = getStationRecipes(entry);
                const ready = recipes.filter(
                    recipe => getRecipeStatus(recipe, crafter).canCraft,
                ).length;
                const available = recipes.length > 0;
                return (
                    <ListRow
                        key={entry}
                        lead={<i className={`${STATION_ICONS[entry]} crafting__icon`}></i>}
                        title={t(entry)}
                        subtitle={available ? undefined : t('comingSoon')}
                        badges={
                            available ? (
                                <span className="badge" title={t('recipeGroup_ready')}>
                                    {ready}/{recipes.length}
                                </span>
                            ) : undefined
                        }
                        disabled={!available}
                        onSelect={available ? () => setStation(entry) : undefined}
                    />
                );
            })}
        </div>
    );
}

function StationRecipes({
    station,
    crafter,
    onBack,
}: Readonly<{ station: CraftingStation; crafter: CraftingCharacter; onBack: () => void }>) {
    const { t } = useTranslation();
    const { updateCharacter, readOnly } = useCharacter();
    const { showD20Popup, showToast } = usePopup();

    const stationRecipes = useMemo(() => getStationRecipes(station), [station]);
    const [query, setQuery] = useState('');
    const [selectedId, setSelectedId] = useState<string>();
    /** Outcome of the last D20 roll for the selected recipe: preselects the matching button. */
    const [rolled, setRolled] = useState<boolean>();

    const entries = useMemo<RecipeEntry[]>(() => {
        const search = query.trim().toLowerCase();
        return stationRecipes
            .filter(recipe => !search || t(recipe.result).toLowerCase().includes(search))
            .map(recipe => {
                const status = getRecipeStatus(recipe, crafter);
                return { recipe, status, state: getState(status) };
            })
            .sort(
                (a, b) =>
                    STATES.indexOf(a.state) - STATES.indexOf(b.state) ||
                    t(a.recipe.result).localeCompare(t(b.recipe.result)),
            );
    }, [stationRecipes, query, crafter, t]);

    const groups = STATES.map(state => ({
        state,
        entries: entries.filter(entry => entry.state === state),
    })).filter(group => group.entries.length > 0);

    const selected = entries.find(entry => entry.recipe.id === selectedId) ?? entries[0];

    const select = (id: string | undefined) => {
        setSelectedId(id);
        setRolled(undefined);
    };

    const craft = (succeeded: boolean) => {
        if (!selected) {
            return;
        }
        const { recipe } = selected;
        let changed = false;
        updateCharacter(prev => {
            const change = craftItem(prev, recipe, succeeded);
            changed = change !== null;
            return change ?? {};
        });
        let message: string;
        if (!changed) {
            message = t('craftUnavailable');
        } else if (succeeded) {
            message = t('craftSucceededToast', {
                name: t(recipe.result),
                quantity: recipe.quantity,
            });
        } else {
            message = t(
                consumesOnFailure(recipe)
                    ? 'craftFailedIngredientsLostToast'
                    : 'craftFailedIngredientsKeptToast',
            );
        }
        showToast(message, changed ? 'info' : 'danger');
        setRolled(undefined);
    };

    const canCraft = !readOnly && (selected?.status.canCraft ?? false);
    const needsRoll = canCraft && selected!.status.difficulty > 0;

    /** The popup reports every roll and reroll: the last outcome picks the button shown. */
    const roll = () => {
        if (!selected) {
            return;
        }
        showD20Popup({
            skillId: selected.recipe.skill,
            specialOverride: 'intelligence',
            difficulty: selected.status.difficulty,
            onResult: ({ success }) => setRolled(success),
        });
    };

    return (
        <div className="stack crafting">
            <div className="row crafting__header">
                <IconButton
                    icon="fas fa-arrow-left"
                    label={t('craftingBackToStations')}
                    onClick={onBack}
                />
                <SectionHeader level="sub" title={t(station)} />
            </div>

            {stationRecipes.length > SEARCH_FROM && (
                <input
                    type="search"
                    value={query}
                    onChange={event => {
                        setQuery(event.target.value);
                        select(undefined);
                    }}
                    placeholder={t('searchRecipes')}
                    aria-label={t('searchRecipes')}
                />
            )}

            {entries.length === 0 && <EmptyState>{t('noRecipes')}</EmptyState>}

            <div className="crafting__list">
                {groups.map(group => (
                    <div
                        key={group.state}
                        className={`crafting__group crafting__group--${group.state}`}
                        role="list"
                        aria-label={t(`recipeGroup_${group.state}`)}
                    >
                        <div className="crafting__group-label">
                            <i className={STATE_ICONS[group.state]}></i>
                            {t(`recipeGroup_${group.state}`)}
                            <span className="crafting__group-count">{group.entries.length}</span>
                        </div>
                        {group.entries.map(({ recipe, status, state }) => (
                            <ListRow
                                key={recipe.id}
                                role="listitem"
                                className={`crafting__recipe crafting__recipe--${state}`}
                                title={t(recipe.result)}
                                subtitle={<RecipeSubtitle status={status} state={state} />}
                                badges={
                                    <>
                                        {needsGm(recipe) && <RareMark />}
                                        {state !== 'locked' && (
                                            <span className="badge crafting__difficulty">
                                                {t('difficultyShort', {
                                                    value: status.difficulty,
                                                })}
                                            </span>
                                        )}
                                    </>
                                }
                                selected={recipe.id === selected?.recipe.id}
                                onSelect={() => select(recipe.id)}
                            />
                        ))}
                    </div>
                ))}
            </div>

            {selected && (
                <RecipeDetails
                    recipe={selected.recipe}
                    status={selected.status}
                    readOnly={readOnly}
                />
            )}

            {canCraft && (
                <div className="row crafting__actions">
                    {rolled === false && (
                        <Button variant="danger" grow onClick={() => craft(false)}>
                            {t(
                                consumesOnFailure(selected!.recipe)
                                    ? 'craftConfirmFailureLost'
                                    : 'craftConfirmFailureKept',
                            )}
                        </Button>
                    )}
                    {needsRoll && rolled === undefined && (
                        <Button variant="primary" grow onClick={roll}>
                            <i className="fas fa-dice-d20"></i> {t('roll')}
                        </Button>
                    )}
                    {rolled !== false && (rolled === true || !needsRoll) && (
                        <Button variant="primary" grow onClick={() => craft(true)}>
                            {t('craft')}
                        </Button>
                    )}
                    {/* Difficulty 0 succeeds without a roll; rolling anyway turns successes into AP */}
                    {!needsRoll && rolled === undefined && (
                        <IconButton
                            icon="fas fa-dice-d20"
                            label={t('craftRollForAp')}
                            onClick={roll}
                        />
                    )}
                </div>
            )}
        </div>
    );
}

function RecipeDetails({
    recipe,
    status,
    readOnly,
}: Readonly<{ recipe: Recipe; status: RecipeStatus; readOnly: boolean }>) {
    const { t } = useTranslation();
    const missing = { color: 'var(--failure-color)' };
    const missingRanks = new Map(status.missingPerks.map(({ perk, rank }) => [perk, rank]));

    let hint: string | undefined;
    if (!status.known) {
        hint = t('recipeNeedsPerks');
    } else if (!status.hasIngredients) {
        hint = t('recipeMissingIngredients');
    } else if (status.difficulty === 0) {
        hint = t('recipeNoRollNeeded');
    } else if (!readOnly) {
        hint = t('recipeRollThenReport');
        if (consumesOnFailure(recipe)) {
            hint += ` ${t('recipeFailureLosesIngredients')}`;
        }
    }

    return (
        <div className="stack crafting__details">
            <SectionHeader level="sub" title={t(recipe.result)} />
            <div className="row l-distributed">
                <span>{t('craftTest')}</span>
                <span>
                    {t('intelligence')} + {t(recipe.skill)}
                </span>
            </div>
            <div className="row l-distributed">
                <span>{t('difficulty')}</span>
                <span>
                    {status.difficulty} ({t('complexity')} {recipe.complexity})
                </span>
            </div>
            <div className="row l-distributed">
                <span>{t('recipeRarity')}</span>
                <span>{needsGm(recipe) ? <RareMark /> : t(`recipeRarity_${recipe.rarity}`)}</span>
            </div>
            {needsGm(recipe) && <span className="crafting__hint">{t('recipeRareGm')}</span>}
            {recipe.perks.length > 0 && (
                <div className="row l-distributed">
                    <span>{t('perks')}</span>
                    <span>
                        {recipe.perks.map(({ perk, rank }, index) => (
                            <span key={perk} style={missingRanks.has(perk) ? missing : undefined}>
                                {index > 0 ? ', ' : ''}
                                {t(perk)} {rank}
                            </span>
                        ))}
                    </span>
                </div>
            )}
            <span className="crafting__subheading">{t('ingredients')}</span>
            {status.ingredients.map(({ id, required, owned }) => (
                <div
                    key={id}
                    className={`row l-distributed crafting__ingredient${owned < required ? ' is-missing' : ''}`}
                >
                    <span className="row crafting__ingredient-name">
                        <i className={owned >= required ? 'fas fa-check' : 'fas fa-xmark'}></i>
                        {t(id)}
                    </span>
                    <span>
                        {owned} / {required}
                    </span>
                </div>
            ))}
            {hint && <span className="crafting__hint">{hint}</span>}
        </div>
    );
}

/** What a recipe still needs: missing perks, or how many ingredients are covered. */
function RecipeSubtitle({ status, state }: Readonly<{ status: RecipeStatus; state: RecipeState }>) {
    const { t } = useTranslation();
    if (state === 'locked') {
        return <>{status.missingPerks.map(({ perk, rank }) => `${t(perk)} ${rank}`).join(', ')}</>;
    }
    if (state === 'missingIngredients') {
        const owned = status.ingredients.filter(({ required, owned }) => owned >= required);
        return (
            <>
                {t('recipeIngredientsOwned', {
                    owned: owned.length,
                    total: status.ingredients.length,
                })}
            </>
        );
    }
    return null;
}

/** Marks a Rare recipe only the GM can teach: craftable, but the player checks first. */
function RareMark() {
    const { t } = useTranslation();
    return (
        <span className="crafting__rare" title={t('recipeRareGm')}>
            {t('recipeRarity_rare')}
        </span>
    );
}

export default CraftingPanel;
