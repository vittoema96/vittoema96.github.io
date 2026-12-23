import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitMarkISecuritron_armAttachments: TraitImplementation = {
    id: 'traitMarkISecuritron_armAttachments',
    getGrantedItems: () => [
        {
            id: 'weaponLaserGun',
            quantity: 1,
            equipped: false,
            mods: ['modAutomaticBarrel', 'modRobotBuiltIn'],
        },
        {
            id: 'weaponSubmachineGun',
            quantity: 1,
            equipped: false,
            mods: ['modRobotBuiltIn'],
        },
        { id: 'weaponRobotClaw', quantity: 1, equipped: false, mods: [] },
    ],
};

export default traitMarkISecuritron_armAttachments;
