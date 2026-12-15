import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server, reveal, transfer, schema;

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
    reveal = await load('features/party/mapReveal.ts');
    transfer = await load('features/party/itemTransfer.ts');
    schema = await load('features/character/save/saveFormat.ts');
});

after(async () => {
    await server?.close();
});

const character = (extra = {}) =>
    schema.RawCharacterSchema.parse({
        saveVersion: schema.SAVE_VERSION,
        origin: 'vaultDweller',
        level: 3,
        memberId: 'me',
        ...extra,
    });

const payload = (extra = {}) => ({
    id: 'abcdefgh12345678',
    to: 'me',
    code: 'g00d',
    sentAt: 1_000_000,
    ...extra,
});

test('a reveal round-trips through serialize and parse', () => {
    const sent = payload();
    assert.deepEqual(reveal.parseMapReveal(reveal.serializeMapReveal(sent)), sent);
});

test('claimed and malformed reveals are rejected', () => {
    assert.equal(reveal.parseMapReveal(transfer.serializeClaimed('abcdefgh12345678')), null);
    assert.equal(reveal.parseMapReveal('not json'), null);
    assert.equal(reveal.parseMapReveal(JSON.stringify(payload({ code: 'TOOLONG' }))), null);
    assert.equal(reveal.parseMapReveal(JSON.stringify(payload({ to: 'Bad Id' }))), null);
});

test('a reveal adds the code once and records its id', () => {
    const save = character();
    const change = reveal.receiveMapReveal(save, 'reveal1aaaaaaaaa', 'g00d');
    assert.deepEqual(change, { mapCodes: ['g00d'], receivedTransfers: ['reveal1aaaaaaaaa'] });
    const after = { ...save, ...change };
    assert.equal(reveal.receiveMapReveal(after, 'reveal1aaaaaaaaa', 'g00d'), null);
});

test('a marker deleted after its reveal does not come back from the same reveal', () => {
    const save = character({ mapCodes: [], receivedTransfers: ['reveal1aaaaaaaaa'] });
    assert.equal(reveal.receiveMapReveal(save, 'reveal1aaaaaaaaa', 'g00d'), null);
});

test('revealing a marker the character has only records the id', () => {
    const save = character({ mapCodes: ['g00d'] });
    assert.deepEqual(reveal.receiveMapReveal(save, 'reveal2aaaaaaaaa', 'g00d'), {
        receivedTransfers: ['reveal2aaaaaaaaa'],
    });
});

test('the Overseer reads reveals and claims', () => {
    assert.deepEqual(reveal.parseMapRevealStatus(reveal.serializeMapReveal(payload())), {
        id: 'abcdefgh12345678',
        claimed: false,
        to: 'me',
        code: 'g00d',
    });
    assert.deepEqual(reveal.parseMapRevealStatus(transfer.serializeClaimed('abcdefgh12345678')), {
        id: 'abcdefgh12345678',
        claimed: true,
    });
    assert.equal(reveal.parseMapRevealStatus('not json'), null);
});

test('a reveal is pending until the sheet shows it or a newer sheet lacks it', () => {
    const sent = { id: 'abcdefgh12345678', claimed: false, to: 'me', code: 'g00d' };
    const claim = { id: 'abcdefgh12345678', claimed: true };
    const sheet = (mapCodes, updatedAt) => new Map([['me', { save: { mapCodes }, updatedAt }]]);

    let tracked = reveal.trackReveal(new Map(), sent, 1000);
    assert.deepEqual([...reveal.pendingReveals(tracked.values(), new Map()).get('me')], ['g00d']);
    assert.equal(reveal.pendingReveals(tracked.values(), sheet(['g00d'], 500)).size, 0);

    // The claim may arrive first; it keeps the reveal pending until a newer sheet.
    tracked = reveal.trackReveal(reveal.trackReveal(new Map(), claim, 2000), sent, 1000);
    assert.equal(reveal.pendingReveals(tracked.values(), sheet([], 1500)).size, 1);
    assert.equal(reveal.pendingReveals(tracked.values(), sheet([], 2500)).size, 0);

    // A claim alone (the reveal was never seen) carries no marker.
    assert.equal(reveal.pendingReveals([{ claimedAt: 2000 }], new Map()).size, 0);
});

test('saved map codes are a set: repeats from older versions are dropped on load', () => {
    const save = character({ mapCodes: ['g00d', 'ncrc', 'g00d', 'pr1m', 'ncrc'] });
    assert.deepEqual(save.mapCodes, ['g00d', 'ncrc', 'pr1m']);
});
