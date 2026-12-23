import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitProtectOrDestroy_selfDestruct: TraitImplementation = {
    id: 'traitProtectOrDestroy_selfDestruct',
    getGrantedItems: () => [{ id: 'weaponSelfDestruct', quantity: 1, equipped: false, mods: [] }],
};

export default traitProtectOrDestroy_selfDestruct;
