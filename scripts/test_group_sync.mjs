import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server, sync, clock;

before(async () => {
    server = await createServer({
        configFile: false,
        root,
        resolve: { alias: { '@': `${root}src` } },
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true, entries: [] },
        esbuild: { jsx: 'automatic' },
    });
    sync = await server.ssrLoadModule('/src/features/party/groupSync.ts');
    clock = await server.ssrLoadModule('/src/features/party/clock.ts');
});

after(async () => {
    await server?.close();
});

const member = (pa, extra = {}) => ({
    name: 'A',
    origin: 'vaultDweller',
    level: 3,
    pa,
    seenAt: 1_000_000,
    updatedAt: 1_000_000,
    left: false,
    ap: null,
    apMaxBonus: 0,
    ...extra,
});

test('the group secret is deterministic and depends only on the normalised code', async () => {
    const a = await sync.deriveGroupSecret('ABCD-efgh-jklm');
    const b = await sync.deriveGroupSecret('abcdefghjklm');
    const c = await sync.deriveGroupSecret('abcd-efgh-jkln');
    assert.equal(a.length, 32);
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
});

test('member ids are 12 lowercase alphanumerics and differ between characters', () => {
    const a = sync.newMemberId();
    const b = sync.newMemberId();
    assert.match(a, /^[a-z0-9]{12}$/);
    assert.notEqual(a, b);
});

test('member payloads round-trip through serialisation', () => {
    const payload = member(-2, { left: true });
    assert.deepEqual(sync.parseMemberPayload(sync.serializeMemberPayload(payload)), payload);
});

test('malformed member payloads are rejected', () => {
    const valid = JSON.parse(sync.serializeMemberPayload(member(1)));
    const bad = [
        '',
        'not json',
        'null',
        JSON.stringify({ ...valid, pa: 1000 }),
        JSON.stringify({ ...valid, pa: 1.5 }),
        JSON.stringify({ ...valid, pa: '2' }),
        JSON.stringify({ ...valid, level: 100 }),
        JSON.stringify({ ...valid, level: -1 }),
        JSON.stringify({ ...valid, seenAt: undefined }),
        JSON.stringify({ ...valid, updatedAt: -5 }),
        JSON.stringify({ ...valid, name: 42 }),
    ];
    for (const text of bad) {
        assert.equal(sync.parseMemberPayload(text), null, text);
    }
});

test('names and origins are trimmed and capped', () => {
    const text = JSON.stringify({
        ...JSON.parse(sync.serializeMemberPayload(member(0))),
        name: ' ' + 'x'.repeat(200),
    });
    assert.equal(sync.parseMemberPayload(text).name.length, 64);
});

test('long character names arrive whole', () => {
    const name = 'Jonni "Radioactive Pelvis" Vegas';
    const text = sync.serializeMemberPayload(member(0, { name }));
    assert.equal(sync.parseMemberPayload(text).name, name);
});

test('the group PA is the sum of contributions, and a player does not count their own stale copy', () => {
    const members = new Map([
        ['me', member(2)],
        ['ann', member(3)],
        ['bob', member(-1, { left: true })],
    ]);
    assert.equal(sync.sumContributions(members), 4, 'left members keep their contribution');
    assert.equal(sync.sumContributions(members, 'me'), 2, 'own entry is excluded from "others"');
});

test('the newest shared value wins, ties going to the larger member id', () => {
    assert.equal(sync.latestSharedAP([]), null);
    assert.deepEqual(
        sync.latestSharedAP([
            ['ann', { value: 2, at: 100 }],
            ['bob', { value: 5, at: 300 }],
            ['cid', null],
        ]),
        { value: 5, at: 300 },
    );
    assert.deepEqual(
        sync.latestSharedAP([
            ['bob', { value: 1, at: 300 }],
            ['ann', { value: 4, at: 300 }],
        ]),
        { value: 1, at: 300 },
    );
});

test('before anyone sets a shared value, the group keeps the legacy sum', () => {
    const members = new Map([
        ['me', member(9)], // stale own copy on the relays: ignored
        ['ann', member(3)],
        ['bob', member(-1, { left: true })],
    ]);
    assert.deepEqual(sync.groupAP(members, 'me', { myPA: 2, ap: null }), { value: 4, at: 0 });
    assert.deepEqual(sync.groupAP(members, 'me', { myPA: 9, ap: null }), { value: 6, at: 0 });
});

test('once set, the newest shared value is the group PA, own local value included', () => {
    const members = new Map([
        ['ann', member(3, { ap: { value: 5, at: 200 } })],
        ['bob', member(0, { left: true, ap: { value: 1, at: 100 } })],
    ]);
    assert.equal(sync.groupAP(members, 'me', { myPA: 2, ap: null }).value, 5);
    assert.equal(sync.groupAP(members, 'me', { myPA: 2, ap: { value: 2, at: 300 } }).value, 2);
    // A left member's value still counts when it is the last one set.
    const left = new Map([['bob', member(0, { left: true, ap: { value: 1, at: 400 } })]]);
    assert.equal(sync.groupAP(left, 'me', { myPA: 0, ap: { value: 3, at: 300 } }).value, 1);
});

test('two players adding 1 at the same moment add 1, not 2', () => {
    const start = { value: 5, at: 1000 };
    const annSets = { value: start.value + 1, at: sync.nextStamp(start.at, 2000) };
    const meSets = { value: start.value + 1, at: sync.nextStamp(start.at, 2000) };
    const members = new Map([['ann', member(0, { ap: annSets })]]);
    assert.equal(sync.groupAP(members, 'me', { myPA: 0, ap: meSets }).value, 6);
});

test('shared values are validated, and older payloads without one are accepted', () => {
    const base = JSON.parse(sync.serializeMemberPayload(member(0)));
    const parse = ap => sync.parseMemberPayload(JSON.stringify({ ...base, ap }));
    assert.equal(sync.parseMemberPayload(JSON.stringify({ ...base, ap: undefined })).ap, null);
    assert.deepEqual(parse({ value: 3, at: 10 }).ap, { value: 3, at: 10 });
    // Up to 6 + the largest Inspirational bonus
    assert.deepEqual(parse({ value: 8, at: 10 }).ap, { value: 8, at: 10 });
    assert.equal(parse({ value: 13, at: 10 }), null);
    assert.equal(parse({ value: 2.5, at: 10 }), null);
    assert.equal(parse({ value: 2, at: -1 }), null);
    assert.equal(parse('3'), null);
});

test('the clock offset comes from the server Date header, ignoring rounding noise', () => {
    const sent = Date.parse('2026-12-05T10:00:00.000Z');
    // Device clock one hour behind: the server says 11:00 while the device says 10:00.
    const behind = clock.offsetFromDateHeader('Sat, 05 Dec 2026 11:00:00 GMT', sent, sent + 200);
    assert.ok(Math.abs(behind - 3_600_000) <= 1000, `offset ${behind}`);
    assert.equal(clock.offsetFromDateHeader('Sat, 05 Dec 2026 10:00:00 GMT', sent, sent + 200), 0);
    assert.equal(clock.offsetFromDateHeader(null, sent, sent), null);
    assert.equal(clock.offsetFromDateHeader('not a date', sent, sent), null);
});

test('group values are clamped to 0..6', () => {
    assert.equal(sync.clampGroupAP(-3), 0);
    assert.equal(sync.clampGroupAP(4), 4);
    assert.equal(sync.clampGroupAP(9), 6);
});

test('Inspirational raises the group maximum for everyone, and older payloads count 0', () => {
    const base = JSON.parse(sync.serializeMemberPayload(member(0)));
    assert.equal(
        sync.parseMemberPayload(JSON.stringify({ ...base, apMaxBonus: undefined })).apMaxBonus,
        0,
    );
    assert.equal(sync.parseMemberPayload(JSON.stringify({ ...base, apMaxBonus: -1 })), null);
    assert.equal(sync.parseMemberPayload(JSON.stringify({ ...base, apMaxBonus: 1.5 })), null);

    const members = new Map([
        ['ann', member(0, { apMaxBonus: 1 })],
        ['bob', member(0, { apMaxBonus: 1, left: true })], // left: no longer counts
        ['me', member(0, { apMaxBonus: 1 })], // own relay entry: the character's value wins
    ]);
    assert.equal(sync.groupMaxAP(members, 'me', 0), 7);
    assert.equal(sync.groupMaxAP(members, 'me', 1), 8);
    assert.equal(sync.groupMaxAP(new Map(), 'me', 0), 6);
});

test('the group value is cut to the current maximum', () => {
    const members = new Map([['ann', member(0, { ap: { value: 8, at: 100 } })]]);
    assert.equal(sync.groupAP(members, 'me', { myPA: 0, ap: null }, 8).value, 8);
    assert.equal(sync.groupAP(members, 'me', { myPA: 0, ap: null }).value, 6);
    assert.equal(sync.clampGroupAP(9, 8), 8);
});

test('a member is online only with a recent, non-left heartbeat', () => {
    const now = 10_000_000;
    assert.equal(sync.isOnline(member(0, { seenAt: now - 1000 }), now), true);
    assert.equal(sync.isOnline(member(0, { seenAt: now - sync.ONLINE_WINDOW_MS - 1 }), now), false);
    assert.equal(sync.isOnline(member(0, { seenAt: now, left: true }), now), false);
    assert.equal(sync.isOnline(undefined, now), false);
});

test('version stamps strictly increase even when the clock does not move', () => {
    const first = sync.nextStamp(0, 5000);
    const second = sync.nextStamp(first, 5000);
    const third = sync.nextStamp(second, 1000); // clock went backwards
    assert.equal(first, 5000);
    assert.equal(second, 5001);
    assert.equal(third, 5002);
});

test('relay created_at is strictly increasing, even within one second', () => {
    const first = sync.nextCreatedAt(0, 5_000);
    const second = sync.nextCreatedAt(first, 5_400); // same second as the first publish
    const third = sync.nextCreatedAt(second, 5_600);
    const later = sync.nextCreatedAt(third, 9_000);
    assert.equal(first, 5);
    assert.equal(second, 6);
    assert.equal(third, 7);
    assert.equal(later, 9);
});

test('publish retries grow exponentially and are capped', () => {
    assert.equal(sync.publishRetryDelayMs(0), 1000);
    assert.equal(sync.publishRetryDelayMs(3), 8000);
    assert.equal(sync.publishRetryDelayMs(50), 60000);
});
