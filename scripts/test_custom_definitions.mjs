import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));

let server, definitions, utils, equipment, ops, parse, schema, data;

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
    definitions = await load('features/item/schemas/definition.schemas.ts');
    utils = await load('features/item/utils.ts');
    equipment = await load('features/character/calculations/equipment.ts');
    ops = await load('features/character/save/inventoryOps.ts');
    parse = await load('features/character/save/parseSave.ts');
    schema = await load('features/character/save/saveFormat.ts');
    data = await load('data/index.ts');
});

after(async () => {
    await server?.close();
});

const ammo = () => Object.keys(data.ammo)[0];

const weaponDefinition = (extra = {}) => ({
    ID: 'customDefinition',
    TYPE: 'weapon',
    CATEGORY: 'smallGuns',
    TAGS: [],
    WEIGHT: 1,
    COST: 50,
    RARITY: 1,
    DAMAGE_RATING: 4,
    DAMAGE_TYPES: ['physical'],
    FIRE_RATE: 2,
    RANGE: 'rangeM',
    AMMO_TYPE: ammo(),
    EFFECTS: [],
    QUALITIES: ['qualityTwoHanded'],
    AVAILABLE_MODS: [],
    ...extra,
});

const apparelDefinition = (extra = {}) => ({
    ID: 'customDefinition',
    TYPE: 'apparel',
    CATEGORY: 'armor',
    TAGS: [],
    WEIGHT: 3,
    COST: 20,
    RARITY: 0,
    PHYSICAL_RES: 2,
    ENERGY_RES: 1,
    RADIATION_RES: 0,
    LOCATIONS_COVERED: ['torso'],
    EFFECTS: [],
    AVAILABLE_MODS: [],
    ...extra,
});

const aidDefinition = (extra = {}) => ({
    ID: 'customDefinition',
    TYPE: 'aid',
    CATEGORY: 'chems',
    TAGS: [],
    WEIGHT: 0,
    COST: 10,
    RARITY: 0,
    DURATION: 'durationInstant',
    HP_GAIN: 5,
    RADIOACTIVE: null,
    ADDICTIVE: null,
    ...extra,
});

const customStack = (definition, extra = {}) => ({
    id: 'customDefinition',
    customName: 'Test item',
    quantity: 1,
    mods: [],
    definition,
    ...extra,
});

test('definition schema accepts weapon, apparel and aid and rejects broken ones', () => {
    const { ItemDefinitionSchema } = definitions;
    assert.ok(ItemDefinitionSchema.safeParse(weaponDefinition()).success);
    assert.ok(ItemDefinitionSchema.safeParse(apparelDefinition()).success);
    assert.ok(ItemDefinitionSchema.safeParse(aidDefinition()).success);

    assert.equal(ItemDefinitionSchema.safeParse(weaponDefinition({ RARITY: 9 })).success, false);
    assert.equal(
        ItemDefinitionSchema.safeParse(weaponDefinition({ DAMAGE_TYPES: [] })).success,
        false,
    );
    assert.equal(
        ItemDefinitionSchema.safeParse(weaponDefinition({ AMMO_TYPE: undefined })).success,
        false,
    );
    assert.equal(
        ItemDefinitionSchema.safeParse(apparelDefinition({ LOCATIONS_COVERED: ['tail'] })).success,
        false,
    );
    assert.equal(
        ItemDefinitionSchema.safeParse(aidDefinition({ DURATION: 'forever' })).success,
        false,
    );
});

test('getItemDefinition reads the stack definition for custom items and the database otherwise', () => {
    const definition = weaponDefinition();
    assert.equal(utils.getItemDefinition(customStack(definition)), definition);
    const database = utils.getItemDefinition({ id: 'weaponBow', definition: undefined });
    assert.equal(database.ID, 'weaponBow');
});

test('custom weapon keeps its stats through the modded item data used by the calculations', () => {
    const modded = equipment.getModifiedItemData(customStack(weaponDefinition()));
    assert.equal(modded.DAMAGE_RATING, 4);
    assert.equal(modded.TYPE, 'weapon');
});

test('custom stacks are saved with their definition and read back', () => {
    const save = parse.createCharacter();
    const added = ops.addItem(save, customStack(weaponDefinition()));
    const withItem = { ...save, ...added };
    const stored = JSON.parse(JSON.stringify(schema.toStoredSave(withItem)));
    const loaded = parse.loadSave(stored);
    assert.deepEqual(loaded.items[0].definition, weaponDefinition());
});

test('identical custom stacks merge and different definitions stay apart', () => {
    const save = parse.createCharacter();
    const once = { ...save, ...ops.addItem(save, customStack(weaponDefinition())) };
    const twice = { ...once, ...ops.addItem(once, customStack(weaponDefinition())) };
    assert.equal(twice.items.length, 1);
    assert.equal(twice.items[0].quantity, 2);

    const other = { ...twice, ...ops.addItem(twice, customStack(weaponDefinition({ COST: 99 }))) };
    assert.equal(other.items.length, 2);
});

test('custom stacks cannot be sent to another character', () => {
    assert.equal(ops.canTransferItem(customStack(weaponDefinition())), false);
});

test('custom apparel and aid resolve to their own definitions', () => {
    const apparel = equipment.getModifiedItemData(customStack(apparelDefinition()));
    assert.equal(apparel.PHYSICAL_RES, 2);
    const aid = utils.getItemDefinition(customStack(aidDefinition()));
    assert.equal(aid.HP_GAIN, 5);
});

const withAdded = (save, item) => ({ ...save, ...ops.addItem(save, item) });
const uidOf = (list, name) => list.find(entry => entry.customName === name).uid;

test('editing a custom weapon keeps its equip state and replaces its content', () => {
    const save = withAdded(parse.createCharacter(), customStack(weaponDefinition()));
    const equipped = { ...save, items: save.items.map(item => ({ ...item, equipped: true })) };
    const uid = uidOf(equipped.items, 'Test item');
    const edited = {
        ...equipped,
        ...ops.editCustomStack(equipped, uid, {
            customName: 'Renamed',
            quantity: 2,
            definition: weaponDefinition({ DAMAGE_RATING: 9 }),
        }),
    };
    assert.equal(edited.items.length, 1);
    assert.equal(edited.items[0].customName, 'Renamed');
    assert.equal(edited.items[0].quantity, 2);
    assert.equal(edited.items[0].equipped, true);
    assert.equal(edited.items[0].definition.DAMAGE_RATING, 9);
    assert.notEqual(edited.items[0].uid, uid);
});

test('editing a custom item changes its values and merges into an identical stack', () => {
    const misc = {
        customName: 'Rope',
        quantity: 1,
        COST: 5,
        WEIGHT: 1,
        RARITY: 0,
        TYPE: 'other',
        CATEGORY: 'custom',
        description: 'A',
    };
    let save = withAdded(parse.createCharacter(), misc);
    save = withAdded(save, { ...misc, customName: 'Hook', COST: 9 });
    assert.equal(save.customItems.length, 2);

    const hookUid = uidOf(save.customItems, 'Hook');
    const priced = {
        ...save,
        ...ops.editCustomStack(save, hookUid, { ...misc, COST: 7, customName: 'Hook' }),
    };
    assert.equal(priced.customItems.find(entry => entry.customName === 'Hook').COST, 7);

    const merged = {
        ...priced,
        ...ops.editCustomStack(priced, uidOf(priced.customItems, 'Hook'), misc),
    };
    assert.equal(merged.customItems.length, 1);
    assert.equal(merged.customItems[0].customName, 'Rope');
    assert.equal(merged.customItems[0].quantity, 2);
});

test('editing a database item is refused', () => {
    const save = withAdded(parse.createCharacter(), {
        id: 'weaponBow',
        quantity: 1,
        equipped: false,
        mods: [],
    });
    const uid = save.items[0].uid;
    assert.equal(ops.editCustomStack(save, uid, { ...customStack(weaponDefinition()) }), null);
});
