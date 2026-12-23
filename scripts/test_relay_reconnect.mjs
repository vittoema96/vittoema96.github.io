import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const RETRY_WAIT_MS = 5100;

/** Stands in for the relays: `online` decides whether connections open. */
const network = { online: true, sockets: new Set(), stored: [] };

class FakeWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    readyState = 0;
    constructor(url) {
        this.url = url;
        setTimeout(() => {
            if (network.online) {
                this.readyState = 1;
                network.sockets.add(this);
                this.onopen?.();
            } else {
                this.readyState = 3;
                this.onerror?.();
            }
        });
    }
    send(text) {
        const [type, id] = JSON.parse(text);
        if (type === 'REQ') {
            setTimeout(() => {
                for (const event of network.stored) {
                    this.onmessage?.({ data: JSON.stringify(['EVENT', id, event]) });
                }
                this.onmessage?.({ data: JSON.stringify(['EOSE', id]) });
            });
        }
    }
    close() {
        this.readyState = 3;
        network.sockets.delete(this);
    }
}

function dropNetwork() {
    network.online = false;
    for (const socket of [...network.sockets]) {
        socket.readyState = 3;
        network.sockets.delete(socket);
        socket.onclose?.({});
    }
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

let server, relay, transfers, finalizeEvent, generateSecretKey, originalWebSocket;

before(async () => {
    originalWebSocket = globalThis.WebSocket;
    globalThis.WebSocket = FakeWebSocket; // nostr-tools reads it when it is first imported
    ({ finalizeEvent, generateSecretKey } = await import('nostr-tools'));
    server = await createServer({
        configFile: false,
        root,
        resolve: { alias: { '@': `${root}src` } },
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true, entries: [] },
        esbuild: { jsx: 'automatic' },
    });
    relay = await server.ssrLoadModule('/src/features/party/groupRelay.ts');
    transfers = await server.ssrLoadModule('/src/features/party/itemTransfer.ts');
});

after(async () => {
    dropNetwork(); // an open connection keeps pinging, and the process alive
    globalThis.WebSocket = originalWebSocket;
    await server?.close();
});

const offer = (secret, id) =>
    finalizeEvent(
        {
            kind: 30078,
            created_at: Math.floor(Date.now() / 1000),
            tags: [
                ['d', transfers.transferDTag(id)],
                ['t', transfers.TRANSFER_TAG],
                ['t', transfers.recipientTag('bob')],
            ],
            content: transfers.serializeTransferPayload({
                id,
                from: 'ann',
                fromName: 'Ann',
                to: 'bob',
                item: { id: 'weaponCombatKnife', quantity: 1, mods: [] },
                sentAt: Date.now(),
            }),
        },
        secret,
    );

test('a transfer sent while the connection was down arrives after it returns', async () => {
    network.online = true;
    network.stored = [];
    const secret = generateSecretKey();
    const received = [];
    const stop = relay.subscribeTransfers(secret, 'bob', t => received.push(t.payload.id));
    await wait(100);
    assert.equal(network.sockets.size, 4, 'connected to every relay');

    dropNetwork();
    network.stored = [offer(secret, 'sentwhileoffline')];
    network.online = true;
    await wait(RETRY_WAIT_MS);
    assert.deepEqual([...new Set(received)], ['sentwhileoffline']);
    stop();
});

test('a subscription started offline connects later, and a stopped one never does', async () => {
    dropNetwork();
    const secret = generateSecretKey();
    network.stored = [offer(secret, 'sentbeforestart')];
    const received = [];
    const ignored = [];
    const stop = relay.subscribeTransfers(secret, 'bob', t => received.push(t.payload.id));
    const stopEarly = relay.subscribeTransfers(secret, 'bob', t => ignored.push(t.payload.id));
    await wait(100);
    stopEarly();
    network.online = true;
    await wait(RETRY_WAIT_MS);
    assert.deepEqual([...new Set(received)], ['sentbeforestart']);
    assert.deepEqual(ignored, []);
    stop();
});
