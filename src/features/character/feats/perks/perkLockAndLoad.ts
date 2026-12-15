import type { PerkImplementation } from '@/features/character/feats/types.ts';

// TODO Do we applicate this AFTER calculating fire rate?
const perkLockAndLoad: PerkImplementation = {
    id: 'perkLockAndLoad',
    getFireRateBonus: ({ rank }, _character, itemData) =>
        itemData.CATEGORY === 'bigGuns' && Number(itemData.FIRE_RATE) > 0 ? rank : 0,
};

export default perkLockAndLoad;
