import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server, migrations, parse, data;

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
    migrations = await load('features/character/save/migrations.ts');
    parse = await load('features/character/save/parseSave.ts');
    data = await load('data/index.ts');
});

after(async () => {
    await server?.close();
});

const item = (id, extra = {}) => ({ id, quantity: 1, equipped: false, mods: [], ...extra });
const v5 = (extra = {}) => ({ saveVersion: 5, origin: 'survivor', ...extra });

test('a hidden item whose new ID the character already has is dropped, not duplicated', () => {
    const save = parse.loadSave(
        v5({ items: [item('weaponNailGun'), item('weaponRailwayRifle'), item('foodCannedMeat')] }),
    );
    const rifles = save.items.filter(i => i.id === 'weaponRailwayRifle');
    assert.equal(rifles.length, 1);
    assert.equal(rifles[0].quantity, 1);
    assert.ok(!save.items.some(i => i.id === 'weaponNailGun'));
    // Nothing to collide with: renamed
    assert.equal(save.items.find(i => i.id === 'foodPottedMeat')?.quantity, 1);
});

test('a hidden item alone is renamed, in the character and companions', () => {
    const migrated = migrations.runMigrations(
        v5({
            items: [item('weaponNailGun'), item('medsPsychotat', { quantity: 3 })],
            companions: { dog: { items: [item('weaponHammer')] } },
        }),
    );
    assert.deepEqual(
        migrated.items.map(i => [i.id, i.quantity]),
        [
            ['weaponRailwayRifle', 1],
            ['chemPsychotats', 3],
        ],
    );
    assert.equal(migrated.companions.dog.items[0].id, 'weaponRollingPin');
});

test('old mod and legendary IDs are renamed by item kind; removed mods are dropped', () => {
    const migrated = migrations.runMigrations(
        v5({
            items: [
                item('weaponLaserGun', { mods: ['modLongScopeEnergy', 'legendaryHunter'] }),
                item('weaponTireIron', { mods: ['modSpikedTireIron'] }),
                item('armorLeatherChestPiece', { mods: ['legendaryHunter'] }),
                item('weapon10mmPistol', { mods: ['legendaryLucky_W'] }),
                item('armorLeatherArm', { mods: ['legendaryLucky_A'] }),
            ],
        }),
    );
    assert.deepEqual(
        migrated.items.map(i => i.mods),
        [
            ['modLongScope', 'legendaryHunterWeapon'],
            [],
            ['legendaryHunterArmor'],
            ['legendaryLuckyWeapon'],
            ['legendaryLuckyArmor'],
        ],
    );
});

test('old perks are renamed once and removed origin traits no longer block loading', () => {
    const save = parse.loadSave(
        v5({
            origin: 'ghoul',
            perks: ['perkPrudent', 'perkDaring', 'perkDaringNature'],
            traits: ['traitGhoulAgeless', 'traitGhoulDiscrimination'],
        }),
    );
    assert.deepEqual(save.perks, ['perkCautiousNature', 'perkDaringNature']);
    assert.deepEqual(save.traits, []);
});

test('every item and mod rename chain ends on an ID the data has', () => {
    const tables = [
        migrations.ITEM_RENAMES,
        migrations.LEGACY_ITEM_RENAMES,
        migrations.ITEM_CONVERSIONS,
        migrations.ITEM_RENAMES_V3,
        migrations.ITEM_RENAMES_V4,
        migrations.ITEM_RENAMES_V5,
        migrations.ITEM_RENAMES_V6,
    ];
    for (const oldId of tables.flatMap(Object.keys)) {
        const { items } = migrations.runMigrations({ items: [item(oldId)] });
        for (const { id, mods } of items) {
            assert.ok(data.allItems[id], `${oldId} migrates to unknown item ${id}`);
            for (const m of mods) {
                assert.ok(data.mod[m], `${oldId} migrates with unknown mod ${m}`);
            }
        }
    }
    const modTables = [
        migrations.MOD_RENAMES,
        migrations.MOD_RENAMES_V3,
        migrations.MOD_RENAMES_V6,
    ];
    for (const oldMod of modTables.flatMap(Object.keys)) {
        const { items } = migrations.runMigrations({
            items: [item('weapon10mmPistol', { mods: [oldMod] })],
        });
        for (const m of items[0].mods) {
            assert.ok(
                data.mod[m] || data.legendaryEffects[m],
                `${oldMod} migrates to unknown mod ${m}`,
            );
        }
    }
});

test('every retired ID in saved-ids.json is migrated away to IDs the data has', async () => {
    const { retired } = (
        await import('../data/manifests/saved-ids.json', { with: { type: 'json' } })
    ).default;
    const has = id =>
        [data.allItems, data.perks, data.traits, data.legendaryEffects].some(set => set[id]);
    for (const id of Object.keys(retired)) {
        let left;
        if (id.startsWith('perk')) {
            left = migrations.runMigrations({ perks: [id] }).perks;
        } else if (id.startsWith('trait')) {
            left = migrations.runMigrations({ traits: [id] }).traits;
        } else if (id.startsWith('mod') || id.startsWith('legendary')) {
            const host = /_A$|Armor$/.test(id) ? 'armorLeatherChestPiece' : 'weapon10mmPistol';
            left = migrations.runMigrations({ items: [item(host, { mods: [id] })] }).items[0].mods;
        } else {
            const { items } = migrations.runMigrations({ items: [item(id)] });
            left = items.flatMap(i => [i.id, ...i.mods]);
        }
        assert.ok(!left.includes(id), `${id} is retired but no migration changes it`);
        for (const next of left) {
            assert.ok(has(next), `${id} migrates to ${next}, which the data does not have`);
        }
    }
});
