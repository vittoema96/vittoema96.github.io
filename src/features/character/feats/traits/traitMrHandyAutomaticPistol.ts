import type { TraitImplementation } from '@/features/character/feats/types.ts';

const traitMrHandyAutomaticPistol: TraitImplementation = {
    id: 'traitMrHandyAutomaticPistol',
    getGrantedItems: () => [
        {
            id: 'weapon10mmPistol',
            quantity: 1,
            equipped: false,
            mods: ['modAutomaticReceiver', 'modMrHandyArm'],
        },
    ],
};

export default traitMrHandyAutomaticPistol;
