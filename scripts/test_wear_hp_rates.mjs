import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));

let server;
let parse;
let update;
let normalizing;
let calculations;
let feats;
let apparel;
let itemTypes;
let data;
let en;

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
    parse = await load('features/character/save/parseSave.ts');
    update = await load('features/character/save/applyUpdate.ts');
    normalizing = await load('features/character/save/normalize.ts');
    calculations = await load('features/character/calculations/characterCalculations.ts');
    feats = await load('features/character/feats/rules.ts');
    apparel = await load('features/item/apparel.ts');
    itemTypes = await load('features/item/types.ts');
    data = await load('data/index.ts');
    en = (await import('../src/locales/en.json', { with: { type: 'json' } })).default;
});

after(async () => {
    await server?.close();
});

const CUSTOM_ID = 'customDefinition';

function customWeapon(name, damage, quantity = 1) {
    return {
        id: CUSTOM_ID,
        customName: name,
        quantity,
        mods: [],
        equipped: false,
        definition: { TYPE: 'weapon', CATEGORY: 'smallGuns', DAMAGE_RATING: damage },
    };
}

function customApparel(category, equipped) {
    return {
        id: CUSTOM_ID,
        customName: category,
        quantity: 1,
        mods: [],
        equipped,
        definition: { TYPE: 'apparel', CATEGORY: category },
    };
}

test('exchange rates accept decimals, currency amounts stay whole', () => {
    const start = parse.createCharacter();
    const updated = update.applyUpdate(start, {
        exchangeRates: { ...start.exchangeRates, legionDenarius: 4.5 },
    });
    assert.equal(updated.exchangeRates.legionDenarius, 4.5);

    assert.throws(() => update.applyUpdate(start, { caps: 1.5 }));
});

test('custom items with the same name but different definitions are not merged', () => {
    const merged = normalizing.normalizeStacks([
        customWeapon('Pipe Rifle', 3),
        customWeapon('Pipe Rifle', 5),
    ]);
    assert.equal(merged.length, 2);
    assert.deepEqual(merged.map(item => item.definition.DAMAGE_RATING).sort(), [3, 5]);
});

test('identical custom definitions still merge into one stack', () => {
    const merged = normalizing.normalizeStacks([
        customWeapon('Pipe Rifle', 3),
        customWeapon('Pipe Rifle', 3, 2),
    ]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].quantity, 3);
});

test('rads lower current HP and removing them does not heal', () => {
    const start = parse.createCharacter();
    const maxHp = calculations.calculateCharacter(start).maxHp;

    const irradiated = update.applyUpdate(start, { rads: 8 });
    assert.equal(irradiated.currentHp, maxHp - 8);

    const cured = update.applyUpdate(irradiated, { rads: 0 });
    assert.equal(cured.currentHp, maxHp - 8);
    assert.equal(calculations.calculateCharacter(cured).currentHp, maxHp - 8);
});

test('raising max HP while irradiated still adds the delta to current HP', () => {
    const start = parse.createCharacter();
    const maxHp = calculations.calculateCharacter(start).maxHp;
    const irradiated = update.applyUpdate(start, { rads: 8 });

    const boosted = update.applyUpdate(irradiated, { maxHpBonus: 3 });
    assert.equal(boosted.currentHp, maxHp - 8 + 3);
});

test('Sturdy Frame only lightens armor that is worn, not Power Armor or clothing', () => {
    const perks = ['perkSturdyFrame'];
    const armor = { TYPE: 'apparel', CATEGORY: 'metalArmor' };
    const multiplier = (itemData, equipped) =>
        feats.getItemWeightMultiplier(itemData, perks, [], undefined, equipped);

    assert.equal(multiplier(armor, false), 1);
    assert.equal(multiplier(armor, true), 0.75);
    assert.equal(multiplier({ TYPE: 'apparel', CATEGORY: 'clothing' }, true), 1);
    assert.equal(multiplier({ TYPE: 'apparel', CATEGORY: 'headgear' }, true), 1);
    assert.equal(multiplier({ TYPE: 'apparel', CATEGORY: 'powerArmor' }, true), 1);
});

test('Ironclad Revenant counts only worn armor, not clothing or backpacks', () => {
    const start = parse.createCharacter();
    const perks = ['perkIronclad'];
    const drWith = items =>
        feats.getLocationDRBonus(start.special, items, perks, [], undefined, {
            isEncumbered: false,
        });

    assert.deepEqual(drWith([customApparel('clothing', true)]), {
        physical: 0,
        energy: 0,
        radiation: 0,
    });
    assert.deepEqual(drWith([customApparel('backpack', true)]), {
        physical: 0,
        energy: 0,
        radiation: 0,
    });
    // Outfits and standalone headgear are not armor (Corebook: clothing, outfits, armor, headgear)
    assert.deepEqual(drWith([customApparel('outfit', true)]), {
        physical: 0,
        energy: 0,
        radiation: 0,
    });
    assert.deepEqual(drWith([customApparel('headgear', true)]), {
        physical: 0,
        energy: 0,
        radiation: 0,
    });
    assert.deepEqual(drWith([customApparel('metalArmor', true)]), {
        physical: 1,
        energy: 1,
        radiation: 0,
    });
    assert.deepEqual(drWith([customApparel('metalArmor', false)]), {
        physical: 0,
        energy: 0,
        radiation: 0,
    });
});

test('every apparel category is known, has a layer and a label', () => {
    for (const item of Object.values(data.apparel)) {
        assert.ok(
            itemTypes.APPAREL_CATEGORIES.includes(item.CATEGORY),
            `${item.ID}: ${item.CATEGORY}`,
        );
        assert.ok(apparel.getCategoryLayer(item.CATEGORY), `${item.ID}: no layer`);
        assert.ok(en[item.CATEGORY], `${item.CATEGORY}: no label`);
    }
});

test('armor pieces of different sets on the same location conflict', () => {
    const wood = data.apparel.armorWoodArmorChestPiece;
    const metal = data.apparel.armorMetalChestPiece;
    const worn = id => ({ id, quantity: 1, equipped: true, mods: [] });
    assert.equal(apparel.hasApparelConflict(worn(wood.ID), worn(metal.ID)), true);
});
