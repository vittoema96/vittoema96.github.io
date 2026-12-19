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
let syncGmFromStorage;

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
    ({ useOverseerStore, syncGmFromStorage } = await load('app/overseer/useOverseerStore.ts'));
});

after(async () => {
    await server?.close();
});

beforeEach(() => storage.clear());

test('a fresh device has no GM slot and no open one; a new one takes slot 0', () => {
    const loaded = overseerStorage.loadGmStorage();
    assert.equal(loaded.activeGm, null);
    assert.deepEqual(loaded.slots, []);
    assert.equal(overseerStorage.getNewGmSlot(loaded.slots), 0);
});

test('a new GM slot goes after the others, up to the cap', () => {
    const gm = { partyCode: null, memberId: 'gm', groupPA: null, overseerAP: 0 };
    assert.equal(overseerStorage.getNewGmSlot([gm, gm]), 2);
    const full = Array.from({ length: overseerStorage.MAX_GM_SLOTS }, () => gm);
    assert.equal(overseerStorage.getNewGmSlot(full), -1);
});

test('the three numbered GM slots of earlier builds become a list without empty entries', () => {
    const gm = id => ({ partyCode: null, memberId: id, groupPA: null, overseerAP: 0 });
    storage.set(
        overseerStorage.GM_SLOTS_KEY,
        JSON.stringify({ activeGm: 2, slots: [null, gm('b'), gm('c')] }),
    );
    const loaded = overseerStorage.loadGmStorage();
    assert.deepEqual(
        loaded.slots.map(slot => slot.memberId),
        ['b', 'c'],
    );
    assert.equal(loaded.activeGm, 1, 'the open slot follows its entry');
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

test('opening a new GM slot creates its context, and changes touch only the open slot', () => {
    const store = useOverseerStore;
    store.setState({ slots: [], activeGm: null });
    store.getState().openGm(0);
    store.getState().exitGm();
    store.getState().openGm(1);
    assert.ok(store.getState().slots[1].memberId);
    assert.equal(store.getState().activeGm, 1);

    store.getState().setPartyCode('ABCD-EFGH');
    store.getState().adjustOverseerAP(2);
    assert.equal(store.getState().slots[1].partyCode, 'ABCD-EFGH');
    assert.equal(store.getState().slots[1].overseerAP, 2);
    assert.equal(store.getState().slots[0].partyCode, null);

    store.getState().exitGm();
    assert.equal(store.getState().activeGm, null);
    const persisted = overseerStorage.loadGmStorage();
    assert.equal(persisted.activeGm, null);
    assert.equal(persisted.slots[1].partyCode, 'ABCD-EFGH');
});

test('deleting a GM slot removes it from the list; deleting the open one returns to a character', () => {
    const store = useOverseerStore;
    store.setState({ slots: [], activeGm: null });
    for (const index of [0, 1, 2]) {
        store.getState().openGm(index);
    }
    const [, second, third] = store.getState().slots;
    store.getState().deleteGm(0);
    assert.deepEqual(store.getState().slots, [second, third]);
    assert.equal(store.getState().activeGm, 1, 'the open slot moves up with the list');
    store.getState().deleteGm(1);
    assert.deepEqual(store.getState().slots, [second]);
    assert.equal(store.getState().activeGm, null);
    assert.equal(JSON.parse(storage.get(overseerStorage.GM_SLOTS_KEY)).slots.length, 1);
});

test('another tab saving the GM slots is taken in, keeping this tab on its open slot', () => {
    const gm = id => ({ partyCode: null, memberId: id, groupPA: null, overseerAP: 0 });
    const write = (activeGm, slots) =>
        storage.set(overseerStorage.GM_SLOTS_KEY, JSON.stringify({ activeGm, slots }));
    write(null, [gm('a'), gm('b')]);
    syncGmFromStorage();
    useOverseerStore.getState().openGm(1);
    assert.equal(useOverseerStore.getState().activeGm, 1);

    // The other tab deleted 'a' and added 'c': this tab stays on 'b' and writes nothing back
    write(null, [gm('b'), gm('c')]);
    const written = storage.get(overseerStorage.GM_SLOTS_KEY);
    syncGmFromStorage();
    assert.equal(useOverseerStore.getState().activeGm, 0);
    assert.equal(useOverseerStore.getState().slots[0].memberId, 'b');
    assert.equal(storage.get(overseerStorage.GM_SLOTS_KEY), written);

    // The other tab deleted 'b': this tab goes back to a character
    write(null, [gm('c')]);
    syncGmFromStorage();
    assert.equal(useOverseerStore.getState().activeGm, null);
});
