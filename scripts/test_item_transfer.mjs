import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server, transfer, ops, schema;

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
    transfer = await load('features/party/itemTransfer.ts');
    ops = await load('features/character/save/inventoryOps.ts');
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

const offer = (extra = {}) => ({
    id: 'abcdefgh12345678',
    from: 'friend',
    fromName: '  Nick  ',
    to: 'me',
    item: { id: 'weapon10mmPistol', quantity: 1, mods: [] },
    sentAt: 1_000_000,
    ...extra,
});

const customItem = {
    customName: 'Lucky Spoon',
    quantity: 3,
    COST: 5,
    WEIGHT: 0.5,
    RARITY: 1,
    TYPE: 'other',
    CATEGORY: 'misc',
};

test('an offer round-trips through serialize and parse', () => {
    const payload = offer();
    const parsed = transfer.parseTransferPayload(transfer.serializeTransferPayload(payload));
    assert.deepEqual(parsed, { ...payload, fromName: 'Nick' });
});

test('claimed transfers and malformed offers are rejected whole', () => {
    const parse = value => transfer.parseTransferPayload(JSON.stringify(value));
    assert.equal(
        transfer.parseTransferPayload(transfer.serializeClaimed('abcdefgh12345678')),
        null,
    );
    assert.equal(transfer.parseTransferPayload('not json'), null);
    assert.equal(parse(offer({ to: 'NOT VALID' })), null);
    assert.equal(parse(offer({ id: 'short' })), null);
    assert.equal(parse(offer({ item: { id: 'weapon10mmPistol', quantity: 0, mods: [] } })), null);
    assert.equal(parse(offer({ item: { id: 'weapon10mmPistol', quantity: 1.5, mods: [] } })), null);
    assert.equal(parse(offer({ item: { ...customItem, COST: -1 } })), null);
});

test('only the item fields that travel are kept (no uid, equipped, side or grant)', () => {
    const parsed = transfer.parseTransferPayload(
        JSON.stringify(
            offer({
                item: {
                    id: 'weapon10mmPistol',
                    quantity: 2,
                    mods: ['modAutomaticReceiver'],
                    uid: 'x',
                    equipped: true,
                    side: 'left',
                    grantedBy: 'perkX',
                },
            }),
        ),
    );
    assert.deepEqual(parsed.item, {
        id: 'weapon10mmPistol',
        quantity: 2,
        mods: ['modAutomaticReceiver'],
    });
    const custom = transfer.parseTransferPayload(
        JSON.stringify(offer({ item: { ...customItem, uid: 'y' } })),
    );
    assert.deepEqual(custom.item, customItem);
});

test('a long custom name is cut, not rejected (the item already left the sender)', () => {
    const longName = 'A'.repeat(transfer.MAX_TRANSFER_NAME_LENGTH + 40);
    const parsed = transfer.parseTransferPayload(
        transfer.serializeTransferPayload(
            offer({
                item: { id: 'weapon10mmPistol', quantity: 1, mods: [], customName: longName },
            }),
        ),
    );
    assert.equal(parsed.item.customName, longName.slice(0, transfer.MAX_TRANSFER_NAME_LENGTH));
    const blank = transfer.parseTransferPayload(
        transfer.serializeTransferPayload(
            offer({ item: { id: 'weapon10mmPistol', quantity: 1, mods: [], customName: '   ' } }),
        ),
    );
    assert.deepEqual(blank.item, { id: 'weapon10mmPistol', quantity: 1, mods: [] });
});

test('takeItem removes part of a stack and returns what was taken', () => {
    const save = character({
        items: [{ id: 'weapon10mmPistol', quantity: 3, mods: ['modAutomaticReceiver'] }],
    });
    save.items[0].uid = 'stack';
    const result = ops.takeItem(save, 'stack', 2);
    assert.deepEqual(result.item, {
        id: 'weapon10mmPistol',
        quantity: 2,
        mods: ['modAutomaticReceiver'],
    });
    assert.equal(result.change.items[0].quantity, 1);
    assert.equal(ops.takeItem(save, 'stack', 5).item.quantity, 3);
    assert.equal(ops.takeItem(save, 'gone', 1), null);
});

test('granted items cannot be taken', () => {
    const save = character({
        items: [{ id: 'weapon10mmPistol', quantity: 1, mods: [], grantedBy: 'trait' }],
    });
    save.items[0].uid = 'granted';
    assert.equal(ops.takeItem(save, 'granted', 1), null);
});

test('receiveItem adds the item once per transfer id, unequipped', () => {
    const save = character();
    const first = ops.receiveItem(save, 'abcdefgh12345678', {
        id: 'weapon10mmPistol',
        quantity: 2,
        mods: [],
    });
    assert.deepEqual(first.receivedTransfers, ['abcdefgh12345678']);
    assert.equal(first.items.length, 1);
    assert.equal(first.items[0].quantity, 2);
    assert.equal(first.items[0].equipped, false);
    assert.equal(ops.receiveItem({ ...save, ...first }, 'abcdefgh12345678', customItem), null);
});

test('unknown items are recorded as received but not added', () => {
    const update = ops.receiveItem(character(), 'abcdefgh12345678', {
        id: 'weaponDoesNotExist',
        quantity: 1,
        mods: [],
    });
    assert.deepEqual(update, { receivedTransfers: ['abcdefgh12345678'] });
});

test('the received transfer list is bounded, dropping the oldest ids', () => {
    const ids = Array.from({ length: ops.MAX_RECEIVED_TRANSFERS }, (_, i) => `id${i}`);
    const update = ops.receiveItem(character({ receivedTransfers: ids }), 'newest', customItem);
    assert.equal(update.receivedTransfers.length, ops.MAX_RECEIVED_TRANSFERS);
    assert.equal(update.receivedTransfers[0], 'id1');
    assert.equal(update.receivedTransfers.at(-1), 'newest');
});
