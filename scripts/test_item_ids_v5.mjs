import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server;
let migrations;
let saveFormat;

before(async () => {
    server = await createServer({
        configFile: false,
        root,
        resolve: { alias: { '@': `${root}src` } },
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true, entries: [] },
        esbuild: { jsx: 'automatic' },
    });
    migrations = await server.ssrLoadModule('/src/features/character/save/migrations.ts');
    saveFormat = await server.ssrLoadModule('/src/features/character/save/saveFormat.ts');
});

after(async () => {
    await server?.close();
});

test('version 5 splits the Thermic Lance and Tesla Rifle IDs, in the character and companions', () => {
    assert.ok(saveFormat.SAVE_VERSION >= 5);
    const save = {
        saveVersion: 4,
        items: [
            { id: 'weaponThermicLance', quantity: 1 },
            { id: 'weaponTeslaRifle', quantity: 1 },
            { id: 'weapon10mmPistol', quantity: 1 },
        ],
        companions: { dog: { items: [{ id: 'weaponTeslaRifle', quantity: 1 }] } },
    };
    const migrated = migrations.runMigrations(save);
    assert.deepEqual(
        migrated.items.map(item => item.id),
        ['weaponThermicLanceNewVegas', 'weaponTeslaRifleWanderers', 'weapon10mmPistol'],
    );
    assert.equal(migrated.companions.dog.items[0].id, 'weaponTeslaRifleWanderers');
    assert.equal(migrated.saveVersion, saveFormat.SAVE_VERSION);
});

test('a version 5 save is not touched again', () => {
    const save = { saveVersion: 5, items: [{ id: 'weaponTeslaRifle', quantity: 1 }] };
    assert.equal(migrations.runMigrations(save).items[0].id, 'weaponTeslaRifle');
});
