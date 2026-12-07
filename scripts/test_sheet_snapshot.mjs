import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server, sheet, schema;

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
    sheet = await load('features/party/sheetSnapshot.ts');
    schema = await load('features/character/save/saveFormat.ts');
});

after(async () => {
    await server?.close();
});

const character = (extra = {}) =>
    schema.RawCharacterSchema.parse({
        saveVersion: schema.SAVE_VERSION,
        name: 'Mira',
        origin: 'vaultDweller',
        level: 4,
        caps: 42,
        ...extra,
    });

test('a sheet round-trips through encode and decode', async () => {
    const key = await sheet.deriveSheetKey('abcd-efgh-jkmn');
    const content = await sheet.encodeSheet(character(), key, 123_456);
    const decoded = await sheet.decodeSheet(content, key);
    assert.ok(decoded);
    assert.equal(decoded.updatedAt, 123_456);
    assert.equal(decoded.save.name, 'Mira');
    assert.equal(decoded.save.level, 4);
    assert.equal(decoded.save.caps, 42);
});

test('the content is encrypted: no readable save data', async () => {
    const key = await sheet.deriveSheetKey('abcd-efgh-jkmn');
    const content = await sheet.encodeSheet(character({ name: 'SecretName' }), key, 1);
    assert.ok(!content.includes('SecretName'));
    assert.ok(!content.includes('vaultDweller'));
});

test('the key follows the code, whatever its formatting', async () => {
    const key = await sheet.deriveSheetKey('abcd-efgh-jkmn');
    const same = await sheet.deriveSheetKey('ABCDEFGHJKMN');
    const content = await sheet.encodeSheet(character(), key, 1);
    assert.ok(await sheet.decodeSheet(content, same));
});

test('another party code cannot read the sheet', async () => {
    const key = await sheet.deriveSheetKey('abcd-efgh-jkmn');
    const other = await sheet.deriveSheetKey('zzzz-zzzz-zzzz');
    const content = await sheet.encodeSheet(character(), key, 1);
    assert.equal(await sheet.decodeSheet(content, other), null);
});

test('malformed content is rejected, never partly used', async () => {
    const key = await sheet.deriveSheetKey('abcd-efgh-jkmn');
    for (const content of [
        '',
        'not json',
        '{}',
        '{"v":2,"iv":"","data":""}',
        '{"v":1,"iv":"AAAA","data":"AAAA"}',
    ]) {
        assert.equal(await sheet.decodeSheet(content, key), null, content);
    }
});

test('uids are not published', async () => {
    const key = await sheet.deriveSheetKey('abcd-efgh-jkmn');
    const save = character({ items: [{ id: 'weapon10mmPistol', quantity: 1, mods: [] }] });
    save.items[0].uid = 'session-handle';
    const content = await sheet.encodeSheet(save, key, 1);
    const decoded = await sheet.decodeSheet(content, key);
    assert.ok(decoded.save.items.every(item => item.uid !== 'session-handle'));
});

test('a typical sheet fits well under the relay size limit', async () => {
    const key = await sheet.deriveSheetKey('abcd-efgh-jkmn');
    const items = Array.from({ length: 80 }, (_, i) => ({
        id: i % 2 ? 'weapon10mmPistol' : 'foodBerry',
        quantity: i + 1,
        mods: [],
    }));
    const content = await sheet.encodeSheet(character({ items }), key, 1);
    assert.ok(content.length < sheet.MAX_SHEET_CONTENT_LENGTH / 4, String(content.length));
});

test('sheet d tags carry the member id', () => {
    assert.equal(sheet.sheetMemberId(sheet.sheetDTag('abc123')), 'abc123');
    assert.equal(sheet.sheetMemberId('pb3k-member:abc123'), null);
    assert.equal(sheet.sheetMemberId('pb3k-sheet:'), null);
    assert.equal(sheet.sheetMemberId(undefined), null);
});
