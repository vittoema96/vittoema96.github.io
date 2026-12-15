import type { PerkImplementation } from '@/features/character/feats/types.ts';
import { WeaponItem } from '@/features/item/schemas/weapon.schemas.ts';
import { Character } from '@/features/character/model/types.ts';

const perkAwareness: PerkImplementation = {
    id: 'perkAwareness',
    // TODO: Require Aim against a Close-range target and carry the bonus to the
    //       next attack against that target, increasing existing Piercing X.
    getWeaponEffects: (_ctx, _character: Character, _itemData: WeaponItem, isAiming: boolean) => {
        if (isAiming) {
            return ['effectPiercing:1'];
        }
        return [];
    },
};

export default perkAwareness;
