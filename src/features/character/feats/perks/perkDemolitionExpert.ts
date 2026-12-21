import type { PerkImplementation } from '@/features/character/feats/types.ts';

// Its explosives recipes list it in PERKS (data/sources/recipes): crafting unlocks them.
const perkDemolitionExpert: PerkImplementation = {
    id: 'perkDemolitionExpert',
    getWeaponItemEffects: (_, itemData) =>
        itemData.QUALITIES.includes('qualityBlast') ? ['effectAdd:effectVicious'] : [],
};

export default perkDemolitionExpert;
