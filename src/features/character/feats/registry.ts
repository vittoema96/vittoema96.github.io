import type { PerkId } from './perks.ts';
import type { TraitId } from './traits.ts';
import type {
    CompanionPerkImplementation,
    FeatContext,
    FeatSelection,
    PerkImplementation,
    TraitImplementation,
} from './types.ts';
import type { Origin } from '../origins/types.ts';
import { featCount } from './utils.ts';

function registerImplementations<T extends { id: string }>(
    modules: Record<string, { default: T }>,
): Map<string, T> {
    const registry = new Map<string, T>();
    for (const [path, module] of Object.entries(modules)) {
        const implementation = module.default;
        if (!implementation?.id) {
            throw new Error(`Feat module "${path}" must export an implementation with an id`);
        }
        if (registry.has(implementation.id)) {
            throw new Error(`Duplicate feat implementation: ${implementation.id}`);
        }
        registry.set(implementation.id, implementation);
    }
    return registry;
}

const perkRegistry = registerImplementations(
    import.meta.glob<{ default: PerkImplementation }>('./perks/perk*.ts', {
        eager: true,
    }),
);
const traitRegistry = registerImplementations(
    import.meta.glob<{ default: TraitImplementation }>('./traits/trait*.ts', {
        eager: true,
    }),
);
const companionPerkRegistry = registerImplementations(
    import.meta.glob<{ default: CompanionPerkImplementation }>(
        './companionPerks/companionPerk*.ts',
        { eager: true },
    ),
);

export function hasPerkImplementation(id: PerkId): boolean {
    return perkRegistry.has(id);
}

export function hasTraitImplementation(id: TraitId): boolean {
    return traitRegistry.has(id);
}

export type ActiveFeat =
    Origin | PerkImplementation | TraitImplementation | CompanionPerkImplementation;

/** The active feats of a selection, each with the context its hooks receive. */
export function getActiveFeatContexts({
    perks,
    traits,
    origin,
    items,
    companion,
}: FeatSelection): { feat: ActiveFeat; ctx: FeatContext }[] {
    // Only the selection: a Character passed as one does not leak its other fields into hooks
    const selection: FeatSelection = { perks, traits, origin, ...(items && { items }) };
    // Order matters for overrides and sequential modifiers: origin, perks, traits, then the companion's perks.
    const active: { feat: ActiveFeat; ctx: FeatContext }[] = origin
        ? [{ feat: origin, ctx: { ...selection, rank: 1 } }]
        : [];
    // Resolve each implementation once; its rank is how many times the selection lists it.
    for (const id of new Set(perks)) {
        const feat = perkRegistry.get(id);
        if (feat) {
            active.push({ feat, ctx: { ...selection, rank: featCount(perks, id) } });
        }
    }
    for (const id of new Set(traits)) {
        const feat = traitRegistry.get(id);
        if (feat) {
            active.push({ feat, ctx: { ...selection, rank: featCount(traits, id) } });
        }
    }
    for (const id of new Set(companion?.perks)) {
        const feat = companionPerkRegistry.get(id);
        if (feat) {
            active.push({ feat, ctx: { ...selection, rank: 1 } });
        }
    }
    return active;
}

export function getActiveFeats(selection: FeatSelection): ActiveFeat[] {
    return getActiveFeatContexts(selection).map(({ feat }) => feat);
}
