import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const storage = new Map();
globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
    key: index => [...storage.keys()][index] ?? null,
    get length() {
        return storage.size;
    },
};

let server;
let overseerStorage;
let useOverseerStore;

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
    overseerStorage = await load('features/overseer/overseerStorage.ts');
    ({ useOverseerStore } = await load('app/overseer/useOverseerStore.ts'));
});

after(async () => {
    await server?.close();
});

beforeEach(() => storage.clear());

test('a fresh device has three empty GM slots and no open one', () => {
    const loaded = overseerStorage.loadGmStorage();
    assert.equal(loaded.activeGm, null);
    assert.equal(loaded.slots.length, overseerStorage.MAX_GM_SLOTS);
    assert.ok(loaded.slots.every(slot => slot === null));
});

test('the single profile of earlier builds becomes slot 0, open when it was active', () => {
    storage.set(
        overseerStorage.OVERSEER_KEY,
        JSON.stringify({
            active: true,
            partyCode: null,
            memberId: 'gm-one',
            groupPA: null,
            overseerAP: 3,
        }),
    );
    const loaded = overseerStorage.loadGmStorage();
    assert.equal(loaded.activeGm, 0);
    assert.equal(loaded.slots[0].memberId, 'gm-one');
    assert.equal(loaded.slots[0].overseerAP, 3);
    assert.equal(storage.has(overseerStorage.OVERSEER_KEY), false);
    assert.ok(storage.has(overseerStorage.GM_SLOTS_KEY));
});

test('an open slot that is empty is not restored as open', () => {
    storage.set(
        overseerStorage.GM_SLOTS_KEY,
        JSON.stringify({ activeGm: 2, slots: [null, null, null] }),
    );
    assert.equal(overseerStorage.loadGmStorage().activeGm, null);
});

test('opening a GM slot creates its context, and changes touch only the open slot', () => {
    const store = useOverseerStore;
    store.getState().openGm(1);
    const first = store.getState().slots[1];
    assert.ok(first.memberId);
    assert.equal(store.getState().activeGm, 1);

    store.getState().setPartyCode('ABCD-EFGH');
    store.getState().adjustOverseerAP(2);
    assert.equal(store.getState().slots[1].partyCode, 'ABCD-EFGH');
    assert.equal(store.getState().slots[1].overseerAP, 2);
    assert.equal(store.getState().slots[0], null);

    store.getState().exitGm();
    assert.equal(store.getState().activeGm, null);
    assert.equal(store.getState().slots[1].partyCode, 'ABCD-EFGH');

    const persisted = overseerStorage.loadGmStorage();
    assert.equal(persisted.activeGm, null);
    assert.equal(persisted.slots[1].partyCode, 'ABCD-EFGH');
});

test('deleting the open GM slot returns to a character', () => {
    const store = useOverseerStore;
    store.getState().openGm(0);
    store.getState().deleteGm(0);
    assert.equal(store.getState().slots[0], null);
    assert.equal(store.getState().activeGm, null);
});
