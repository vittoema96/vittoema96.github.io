import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));

let server, effects, equipment, data;

before(async () => {
    server = await createServer({
        configFile: false,
        root,
        resolve: { alias: { '@': `${root}src` } },
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true, entries: [] },
        esbuild: { jsx: 'automatic' },
    });
    const load = path => server.ssrLoadModule(`/src/${path}`);
    effects = await load('features/item/effects.ts');
    equipment = await load('features/character/calculations/equipment.ts');
    data = await load('data/index.ts');
});

after(async () => {
    await server?.close();
});

const legendaryId = () => Object.keys(data.legendaryEffects)[0];

/** A base weapon with numeric cost and rarity, and no mods of its own. */
const plainWeapon = () =>
    Object.values(data.allItems).find(
        item =>
            item.TYPE === 'weapon' &&
            typeof item.COST === 'number' &&
            typeof item.RARITY === 'number' &&
            item.RARITY < 6 &&
            item.COST > 0,
    );

test('a legendary item costs 5 times as much and is 2 rarity higher', () => {
    const weapon = plainWeapon();
    const base = effects.getModdedItemData({ id: weapon.ID, mods: [] });
    const legendary = effects.getModdedItemData({ id: weapon.ID, mods: [legendaryId()] });

    assert.equal(legendary.COST, base.COST * 5);
    assert.equal(legendary.RARITY, Math.min(6, base.RARITY + 2));
});

test('rarity never goes above 6 for a legendary item', () => {
    const weapon = Object.values(data.allItems).find(
        item => item.TYPE === 'weapon' && typeof item.RARITY === 'number' && item.RARITY >= 5,
    );
    if (!weapon) {
        return;
    }
    const legendary = effects.getModdedItemData({ id: weapon.ID, mods: [legendaryId()] });
    assert.equal(legendary.RARITY, 6);
});

test('legendary multiplier applies to the base cost only, mods are added on top', () => {
    const weapon = plainWeapon();
    const mod = Object.values(data.allItems).find(
        item => item.TYPE === 'mod' && typeof item.COST === 'number' && item.COST > 0,
    );
    const withMod = effects.getModdedItemData({ id: weapon.ID, mods: [mod.ID] });
    const legendary = effects.getModdedItemData({
        id: weapon.ID,
        mods: [mod.ID, legendaryId()],
    });

    // legendary = 5 × base + mod, withMod = base + mod
    assert.equal(legendary.COST, withMod.COST + 4 * weapon.COST);
});

test('a non-legendary item keeps its cost and rarity', () => {
    const weapon = plainWeapon();
    const modded = effects.getModdedItemData({ id: weapon.ID, mods: [] });

    assert.equal(modded.COST, weapon.COST);
    assert.equal(modded.RARITY, weapon.RARITY);
});

const junkieWeapon = () =>
    Object.values(data.allItems).find(
        item =>
            item.TYPE === 'weapon' &&
            typeof item.DAMAGE_RATING === 'number' &&
            item.CATEGORY === 'smallGuns' &&
            item.RARITY < 6,
    );

test("Junkie's adds +1 CD damage for each addiction the character has", () => {
    const weapon = junkieWeapon();
    const item = { id: weapon.ID, mods: ['legendaryJunkie'] };
    const none = equipment.getModifiedItemData(item, [], [], []);
    const two = equipment.getModifiedItemData(
        item,
        [],
        [],
        ['effectAddicted:addictionBuffout', 'effectAddicted:addictionJet'],
    );

    assert.equal(none.DAMAGE_RATING, weapon.DAMAGE_RATING);
    assert.equal(two.DAMAGE_RATING, weapon.DAMAGE_RATING + 2);
});

test("Junkie's does nothing for a weapon that is not Junkie's, even with addictions", () => {
    const weapon = junkieWeapon();
    const plain = equipment.getModifiedItemData(
        { id: weapon.ID, mods: [] },
        [],
        [],
        ['effectAddicted:addictionBuffout'],
    );

    assert.equal(plain.DAMAGE_RATING, weapon.DAMAGE_RATING);
});

test('every legendary armor property fits armor and Power Armor on its locations, not clothing', async () => {
    const { fitsLegendaryArmor } = await server.ssrLoadModule('/src/features/item/apparel.ts');
    const properties = id =>
        Object.values(data.legendaryEffects)
            .filter(
                effect =>
                    effect.FOR_TYPE === 'apparel' &&
                    fitsLegendaryArmor(data.allItems[id], effect.FOR_CATEGORY),
            )
            .map(effect => effect.ID);
    const byLocation = (category, location) =>
        Object.values(data.allItems).find(
            item => item.CATEGORY === category && item.LOCATIONS_COVERED?.join() === location,
        ).ID;

    for (const category of ['combatArmor', 'powerArmor']) {
        const torso = properties(byLocation(category, 'torso'));
        assert.ok(torso.includes('legendaryBolstering'));
        assert.ok(!torso.includes('legendaryAcrobat'));
        assert.ok(properties(byLocation(category, 'leg')).includes('legendaryAcrobat'));
        assert.ok(properties(byLocation(category, 'arm')).includes('legendarySafecracker'));
        assert.ok(properties(byLocation(category, 'head')).includes('legendaryCunning'));
    }
    // A suit covering several locations takes the properties of any of them
    const suit = properties(byLocation('combatArmor', 'arms,legs,torso'));
    assert.ok(suit.includes('legendaryAcrobat') && suit.includes('legendaryBolstering'));

    for (const category of ['clothing', 'outfit', 'headgear', 'backpack']) {
        for (const item of Object.values(data.allItems).filter(i => i.CATEGORY === category)) {
            assert.deepEqual(properties(item.ID), [], item.ID);
        }
    }
    assert.deepEqual(properties('armorPowerArmorFrame'), []);
});

test('legendary armor has +1 Physical and Energy DR, and nothing else changes', () => {
    const armor = Object.values(data.allItems).find(
        item => item.CATEGORY === 'combatArmor' && item.LOCATIONS_COVERED.join() === 'torso',
    );
    const legendary = effects.getModdedItemData({ id: armor.ID, mods: ['legendaryBolstering'] });
    assert.equal(legendary.PHYSICAL_RES, armor.PHYSICAL_RES + 1);
    assert.equal(legendary.ENERGY_RES, armor.ENERGY_RES + 1);
    assert.equal(legendary.RADIATION_RES, armor.RADIATION_RES);
});
