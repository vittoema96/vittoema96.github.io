import type { FeatSelection, PerkImplementation } from '@/features/character/feats/types.ts';
import type { Character, CharacterItem } from '@/features/character/model/types.ts';
import { VIRTUAL_UID_PREFIX } from '@/features/character/save/itemUid.ts';

/** Mysterious Stranger's 44 Magnum */
export const MYSTERIOUS_44_MAGNUM: CharacterItem = {
    uid: `${VIRTUAL_UID_PREFIX}mysteriousStranger44Pistol`,
    id: 'weapon44Pistol', // Mysterious Stranger's signature weapon
    quantity: 1,
    equipped: true,
    mods: ['modSharpshootersGrip', 'modPowerfulReceiver'],
};
/** Combat profile only: no save-schema dependency in an eagerly discovered feat. */
export const MYSTERIOUS_STRANGER: Pick<
    Character,
    'special' | 'skills' | 'specialties' | 'traits' | 'items'
> = {
    special: {
        strength: 4,
        perception: 4,
        endurance: 4,
        charisma: 4,
        intelligence: 4,
        agility: 10,
        luck: 4,
    },
    skills: {
        athletics: 0,
        barter: 0,
        bigGuns: 0,
        energyWeapons: 0,
        explosives: 0,
        lockpick: 0,
        medicine: 0,
        meleeWeapons: 0,
        pilot: 0,
        repair: 0,
        science: 0,
        smallGuns: 6,
        sneak: 0,
        speech: 0,
        survival: 0,
        throwing: 0,
        unarmed: 0,
    },
    specialties: ['smallGuns'],
    traits: [],
    items: [MYSTERIOUS_44_MAGNUM],
};
/** Feats that apply to the Stranger's rolls: it has none of the player's perks or traits. */
export const MYSTERIOUS_STRANGER_FEATS: FeatSelection = { perks: [], traits: [] };

export const perkMysteriousStranger: PerkImplementation = {
    id: 'perkMysteriousStranger',
    manualAction: {
        type: 'skillRoll',
        label: 'summonStranger',
        skillId: 'smallGuns',
        usingItem: MYSTERIOUS_44_MAGNUM,
        roller: 'mysteriousStranger',
        requiredLuck: 1,
    },
};

export default perkMysteriousStranger;
