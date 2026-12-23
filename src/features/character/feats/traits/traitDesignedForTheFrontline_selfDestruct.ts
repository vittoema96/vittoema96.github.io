import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitDesignedForTheFrontline_selfDestruct: TraitImplementation = {
    id: 'traitDesignedForTheFrontline_selfDestruct',
    getGrantedItems: () => [{ id: 'weaponSelfDestruct', quantity: 1, equipped: false, mods: [] }],
};

export default traitDesignedForTheFrontline_selfDestruct;
