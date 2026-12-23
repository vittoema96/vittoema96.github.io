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
let gambling;
let blackjack;
let dash;
let scores;
let routes;
let sentry;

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
    gambling = await load('features/minigames/gambling.ts');
    blackjack = await load('features/minigames/blackjack.ts');
    dash = await load('features/minigames/scavDash.ts');
    scores = await load('features/minigames/scores.ts');
    routes = await load('features/minigames/tradeRoutes.ts');
    sentry = await load('features/minigames/skySentry.ts');
});

after(async () => {
    await server?.close();
});

beforeEach(() => storage.clear());

const card = text => ({ rank: text.slice(0, -1), suit: text.slice(-1) });
const cards = list => list.split(' ').map(card);
const hand = (player, dealer, deck = '', bet = 10) => ({
    deck: deck ? cards(deck) : [],
    player: cards(player),
    dealer: cards(dealer),
    bet,
    doubled: false,
    outcome: null,
});

test('gambling: a pass returns the stake and Double Downs halve each time', () => {
    assert.equal(gambling.doubleDownWinnings(10, 0), 0);
    assert.equal(gambling.doubleDownWinnings(10, 1), 10);
    assert.equal(gambling.doubleDownWinnings(10, 2), 15);
    assert.equal(gambling.doubleDownWinnings(10, 3), 17); // 10 + 5 + 2.5, rounded down
    assert.equal(gambling.gamblingResult(10, 'won', 0), 0); // ×1: breaks even
    assert.equal(gambling.gamblingResult(10, 'won', 1), 10); // ×2
    assert.equal(gambling.gamblingResult(10, 'won', 3), 17); // ×2.75, rounded down
    assert.equal(gambling.gamblingResult(10, 'lost', 3), -10);
});

test('gambling: blackjack and caravan win The Pot, which AP cannot raise', () => {
    assert.equal(gambling.gamblingResult(10, 'won', 3, true), 10);
    assert.equal(gambling.gamblingResult(10, 'lost', 0, true), -10);
    const caravan = gambling.GAMBLING_GAMES.find(g => g.id === 'gambleCaravan');
    assert.deepEqual(
        [caravan.skills[0], caravan.difficulty, caravan.opposed],
        ['science', 1, true],
    );
});

test('gambling: an opposed test goes to more successes, a tie changes nothing', () => {
    assert.equal(gambling.opposedResult(3, 2), 'won');
    assert.equal(gambling.opposedResult(1, 2), 'lost');
    assert.equal(gambling.opposedResult(2, 2), 'tie');
    assert.equal(gambling.gamblingResult(10, 'tie', 2, true), 0);
});

test('gambling: blackjack is Luck + Science at difficulty 2', () => {
    const game = gambling.GAMBLING_GAMES.find(g => g.id === 'gambleBlackjack');
    assert.deepEqual([game.skills[0], game.difficulty], ['science', 2]);
});

test('gambling: d20 bets on parity, the four ranges and the exact number', () => {
    assert.equal(gambling.isD20BetWon('parity', 0, 8), true);
    assert.equal(gambling.isD20BetWon('parity', 1, 8), false);
    assert.equal(gambling.isD20BetWon('quarter', 1, 5), true);
    assert.equal(gambling.isD20BetWon('quarter', 1, 10), false);
    assert.equal(gambling.isD20BetWon('quarter', 3, 20), true);
    assert.equal(gambling.isD20BetWon('exact', 13, 13), true);
    assert.deepEqual(gambling.D20_BET_AP, { parity: 1, quarter: 2, exact: 3 });
});

test('blackjack: aces count 11 unless that busts', () => {
    assert.equal(blackjack.handValue(cards('A♠ K♥')), 21);
    assert.equal(blackjack.handValue(cards('A♠ A♥ 9♦')), 21);
    assert.equal(blackjack.handValue(cards('A♠ K♥ 5♦')), 16);
    assert.equal(blackjack.isBlackjack(cards('A♠ Q♣')), true);
    assert.equal(blackjack.isBlackjack(cards('7♠ 7♣ 7♦')), false);
});

test('blackjack: a shuffled deck holds 52 different cards', () => {
    const deck = blackjack.newDeck();
    assert.equal(new Set(deck.map(c => c.rank + c.suit)).size, 52);
});

test('blackjack: the dealer draws to 17 and the totals are compared', () => {
    const won = blackjack.stand(hand('10♠ 9♥', '10♦ 6♣', '10♥'));
    assert.equal(won.outcome, 'win'); // dealer 26: bust
    assert.equal(blackjack.payout(won), 20);

    const lost = blackjack.stand(hand('10♠ 7♥', '10♦ 8♣'));
    assert.equal(lost.outcome, 'lose');
    assert.equal(blackjack.payout(lost), 0);

    const push = blackjack.stand(hand('10♠ 8♥', '10♦ 8♣'));
    assert.equal(push.outcome, 'push');
    assert.equal(blackjack.payout(push), 10);
});

test('blackjack: hitting over 21 busts; a natural pays 3:2', () => {
    assert.equal(blackjack.hit(hand('10♠ 9♥', '10♦ 6♣', 'K♥')).outcome, 'bust');
    assert.equal(blackjack.payout({ ...hand('A♠ K♥', '9♦ 7♣'), outcome: 'blackjack' }), 25);
});

test('blackjack: double takes one card, doubles the bet and lets the dealer play', () => {
    const result = blackjack.double(hand('5♠ 6♥', '10♦ 7♣', '10♥'));
    assert.equal(result.player.length, 3);
    assert.equal(result.bet, 20);
    assert.equal(result.outcome, 'win'); // 21 against 17
    assert.equal(blackjack.payout(result), 40);
});

test('scav dash: caps score, hazards end the run, lanes stay on the road', () => {
    const start = {
        ...dash.newDash(),
        entities: [{ lane: 1, row: dash.PLAYER_ROW - 1, kind: 'caps' }],
    };
    const next = dash.stepDash(start, () => 0.99); // nothing spawns
    assert.equal(next.score, 11);
    assert.equal(next.entities.length, 0);
    assert.equal(next.alive, true);

    const roach = {
        ...dash.newDash(),
        entities: [{ lane: 1, row: dash.PLAYER_ROW - 1, kind: 'roach' }],
    };
    assert.equal(dash.stepDash(roach, () => 0.99).alive, false);
    // Dodging into a free lane saves the run
    const dodged = dash.stepDash(dash.moveDash(roach, -1), () => 0.99);
    assert.equal(dodged.alive, true);

    assert.equal(dash.moveDash(dash.moveDash(dash.newDash(), -1), -1).lane, 0);
    assert.ok(dash.stepDelay(10_000) >= 90);
});

test('scores: the best score per game is kept, unreadable storage counts as none', () => {
    assert.equal(scores.recordScore('scavDash', 30), true);
    assert.equal(scores.recordScore('scavDash', 20), false);
    assert.equal(scores.getBestScore('scavDash'), 30);
    storage.set(scores.MINIGAME_SCORES_KEY, 'not json');
    assert.equal(scores.getBestScore('scavDash'), 0);
});

// Trade routes: cards as '7♠', 'K♥', 'JK'; a fleet as a list of '7♠' or '7♠+K♥+Q♣'
const rc = text =>
    text === 'JK'
        ? { id: `JK${Math.random()}`, rank: 'JK', suit: null }
        : { id: `${text}${Math.random()}`, rank: text.slice(0, -1), suit: text.slice(-1) };
const fleet = list =>
    list
        ? list.split(' ').map(entry => {
              const [main, ...faces] = entry.split('+');
              return { card: rc(main), faces: faces.map(rc) };
          })
        : [];
const side = (fleets, hand = '', turns = 3) => ({
    deck: [rc('2♣'), rc('3♣')],
    hand: hand ? hand.split(' ').map(rc) : [],
    fleets: fleets.map(fleet),
    turns,
});
const table = (mine, theirs, hand = '') => ({
    player: side(mine, hand),
    opponent: side(theirs, '5♦'),
    turn: 'player',
    bet: 10,
    passes: 0,
    outcome: null,
});

test('trade routes: kings double, queens reverse and set the suit', () => {
    assert.equal(routes.fleetValue(fleet('5♠ 8♥+K♣+K♦')), 37);
    const up = fleet('3♠ 6♥');
    assert.equal(routes.fleetDirection(up), 'up');
    assert.equal(routes.canAddCargo(up, rc('4♣')), false);
    assert.equal(routes.canAddCargo(up, rc('4♥')), true); // same suit: free
    assert.equal(routes.canAddCargo(up, rc('6♥')), false); // never the same value
    const reversed = fleet('3♠ 6♥+Q♣');
    assert.equal(routes.fleetDirection(reversed), 'down');
    assert.equal(routes.fleetSuit(reversed), '♣');
    assert.equal(routes.canAddCargo(reversed, rc('4♦')), true);
    assert.equal(routes.canAddCargo(reversed, rc('9♣')), true);
});

test('trade routes: a route goes to the higher ready fleet, a tie blocks it', () => {
    assert.equal(routes.routeWinner(table(['10♠ 9♥ 3♦', '', ''], ['', '', '']), 0), 'player');
    assert.equal(
        routes.routeWinner(table(['10♠ 9♥ 3♦', '', ''], ['10♣ 9♦ 5♣', '', '']), 0),
        'opponent',
    );
    assert.equal(
        routes.routeWinner(table(['10♠ 9♥ 3♦', '', ''], ['10♣ 9♦ 3♣', '', '']), 0),
        null,
    );
    // Over 26 is not ready
    assert.equal(
        routes.routeWinner(table(['10♠+K♣ 9♥', '', ''], ['10♣ 9♦ 3♣', '', '']), 0),
        'opponent',
    );
});

test('trade routes: the opening starts each empty fleet with a number, then a card is drawn per action', () => {
    const game = routes.newGame(0, () => 0.3);
    assert.equal(game.player.hand.length, 8);
    const opening = routes.legalMoves(game, 'player');
    assert.ok(opening.length > 0);
    assert.ok(opening.every(m => m.kind === 'play' && m.side === 'player'));
    let next = routes.applyMove(game, 'player', opening[0]);
    assert.equal(next.player.hand.length, 7); // no draw in the opening
    // During the opening a started fleet cannot grow, and face cards wait
    const started = table(['5♠', '', ''], ['', '', ''], '7♠ K♥');
    started.player.turns = 1;
    const openingMoves = routes.legalMoves(started, 'player');
    assert.deepEqual(
        openingMoves.map(m => [m.kind, m.fleet, m.target]),
        [
            ['play', 1, undefined],
            ['play', 2, undefined],
        ],
    );
    assert.equal(next.turn, 'opponent');

    const later = table(['5♠', '', ''], ['', '', ''], '7♠ 2♥');
    next = routes.applyMove(later, 'player', { kind: 'discard', cardId: later.player.hand[1].id });
    assert.equal(next.player.hand.length, 2); // drew one
    assert.equal(next.player.deck.length, 1);
});

test('trade routes: jack removes a card, joker sweeps a value or a suit', () => {
    const jack = table(['5♠+K♥ 8♥', '', ''], ['', '', ''], 'J♣');
    let next = routes.applyMove(jack, 'player', {
        kind: 'play',
        cardId: jack.player.hand[0].id,
        side: 'player',
        fleet: 0,
        target: 0,
    });
    assert.equal(routes.fleetValue(next.player.fleets[0]), 8);

    const joker = table(['5♠ 8♥', '5♦', ''], ['5♣ 9♣', '', ''], 'JK');
    next = routes.applyMove(joker, 'player', {
        kind: 'play',
        cardId: joker.player.hand[0].id,
        side: 'player',
        fleet: 0,
        target: 0,
    });
    assert.deepEqual(
        [0, 1].map(i => routes.fleetValue(next.player.fleets[i])),
        [13, 0],
    );
    assert.equal(routes.fleetValue(next.opponent.fleets[0]), 9);

    const ace = table(['A♠ 8♠', '3♠ 4♥', ''], ['', '', ''], 'JK');
    next = routes.applyMove(ace, 'player', {
        kind: 'play',
        cardId: ace.player.hand[0].id,
        side: 'player',
        fleet: 0,
        target: 0,
    });
    assert.equal(routes.fleetValue(next.player.fleets[0]), 1);
    assert.equal(routes.fleetValue(next.player.fleets[1]), 4);
});

test('trade routes: three routes held at once end the game, two of them win', () => {
    const game = table(
        ['10♠ 9♥', '10♣ 9♦ 4♣', '10♥ 9♠ 2♦'],
        ['10♦ 9♣ 4♠', '', ''],
        '3♥',
    );
    const next = routes.applyMove(game, 'player', {
        kind: 'play',
        cardId: game.player.hand[0].id,
        side: 'player',
        fleet: 0,
    });
    assert.equal(next.outcome, 'win');
    assert.equal(routes.tradeRoutesPayout(next), 20);
});

test('trade routes: the computer finishes a full game against itself', () => {
    let seed = 7;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let game = routes.newGame(0, rng);
    for (let turn = 0; turn < 500 && !game.outcome; turn++) {
        const move = routes.chooseMove(game, game.turn, rng);
        assert.ok(move);
        game = routes.applyMove(game, game.turn, move);
    }
    assert.ok(game.outcome);
});

test('trade routes: a queen on a lone card sets descending, each further one reverses', () => {
    assert.equal(routes.fleetDirection(fleet('7♠')), null);
    assert.equal(routes.fleetDirection(fleet('7♠+Q♥')), 'down');
    assert.equal(routes.fleetDirection(fleet('7♠+Q♥+Q♣')), 'up');
    assert.equal(routes.canAddCargo(fleet('7♠+Q♥'), rc('9♣')), false);
    assert.equal(routes.canAddCargo(fleet('7♠+Q♥'), rc('4♣')), true);
    assert.equal(routes.canAddCargo(fleet('7♠+Q♥'), rc('9♥')), true); // queen's suit
});

test('trade routes: a card holds three faces at most; a jack still removes it', () => {
    const game = table(['5♠+K♥+K♣+Q♦', '', ''], ['', '', ''], 'K♦ J♣ JK Q♠');
    const targets = routes
        .legalMoves(game, 'player')
        .filter(m => m.kind === 'play' && m.target !== undefined)
        .map(m => game.player.hand.find(c => c.id === m.cardId).rank);
    assert.deepEqual(targets, ['J']);
});

test('trade routes: an empty hand passes instead of disbanding; two passes end the game', () => {
    const game = table(['10♠ 9♥ 3♦', '5♣', ''], ['', '', ''], '');
    game.player.deck = [];
    game.opponent.deck = [];
    assert.deepEqual(routes.legalMoves(game, 'player'), []);
    // The opponent plays its last card, then nobody can act: route 1 decides
    const opponentTurn = { ...game, turn: 'opponent' };
    const next = routes.applyMove(opponentTurn, 'opponent', {
        kind: 'play',
        cardId: opponentTurn.opponent.hand[0].id,
        side: 'opponent',
        fleet: 1,
    });
    assert.equal(next.player.fleets[0].length, 3);
    assert.equal(next.outcome, 'win');
});

test('homebrew gambling: stake presets match their values (any bet until one is entered), a win doubles the bet', () => {
    assert.equal(gambling.matchingStake(1, 20, 10)?.id, 'gambleStakeLow');
    assert.equal(gambling.matchingStake(2, 18, 40)?.id, 'gambleStakeRaised');
    assert.equal(gambling.matchingStake(5, 12, 500)?.id, 'gambleStakeExtreme');
    // A changed value makes the stake custom
    assert.equal(gambling.matchingStake(2, 20, 10), undefined);
    assert.equal(gambling.matchingStake(1, 20, 30), undefined);
    // No bet yet: the successes and the complication range decide
    for (const stake of gambling.HOMEBREW_STAKES) {
        assert.equal(gambling.matchingStake(stake.difficulty, stake.complicationFrom), stake);
    }
    assert.equal(gambling.homebrewResult(10, 'won'), 10);
    assert.equal(gambling.homebrewResult(10, 'lost'), -10);
    assert.equal(gambling.homebrewResult(10, 'tie'), 0);
    // A jackpot paying five times the bet
    assert.equal(gambling.homebrewResult(10, 'won', 5), 40);
});

test('sky sentry: the nearest battery with ammo fires, and an interceptor bursts where aimed', () => {
    const start = { ...sentry.newSentry(), interlude: 0, toLaunch: 0 };
    assert.equal(sentry.firingBattery(start, { x: 10, y: 100 }), 0);
    const leftEmpty = { ...start, ammo: [0, 10, 10] };
    assert.equal(sentry.firingBattery(leftEmpty, { x: 10, y: 100 }), 1);
    assert.equal(sentry.firingBattery({ ...start, ammo: [0, 0, 0] }, { x: 10, y: 100 }), null);

    const fired = sentry.fireInterceptor(start, { x: 150, y: 100 });
    assert.deepEqual(fired.ammo, [10, 9, 10]);
    // Far enough in one long step: the interceptor arrives and becomes a cloud
    const arrived = sentry.stepSentry(fired, 2, () => 0.5);
    assert.equal(arrived.interceptors.length, 0);
    assert.equal(arrived.clouds.length, 1);
    assert.deepEqual(arrived.clouds[0].pos, { x: 150, y: 100 });
});

test('sky sentry: a cloud catches warheads (and starts a chain), a landing destroys a town', () => {
    const warhead = (id, x, y) => ({
        id,
        from: { x, y: 0 },
        pos: { x, y },
        target: { x, y: sentry.GROUND_Y },
        speed: 0,
    });
    const state = {
        ...sentry.newSentry(),
        interlude: 0,
        toLaunch: 0,
        warheads: [warhead(1, 100, 100), warhead(2, 300, 300)],
        clouds: [{ id: 0, pos: { x: 100, y: 100 }, age: 0.5 }],
        nextId: 10,
    };
    const next = sentry.stepSentry(state, 0.01, () => 0.5);
    assert.deepEqual(
        next.warheads.map(w => w.id),
        [2],
    );
    assert.equal(next.score, 25);
    // The caught warhead burst into a cloud of its own
    assert.equal(next.clouds.length, 2);

    const landing = {
        ...state,
        clouds: [],
        warheads: [{ ...warhead(3, sentry.TOWN_X[0], sentry.GROUND_Y - 1), speed: 100 }],
    };
    const landed = sentry.stepSentry(landing, 0.1, () => 0.5);
    assert.deepEqual(landed.towns, [false, true, true, true]);
    assert.equal(landed.alive, true);
    const lastTown = { ...landing, towns: [true, false, false, false] };
    assert.equal(sentry.stepSentry(lastTown, 0.1, () => 0.5).alive, false);
});

test('sky sentry: a cleared wave scores towns and ammo, then reloads for the next', () => {
    const state = {
        ...sentry.newSentry(),
        interlude: 0,
        toLaunch: 0,
        ammo: [2, 0, 1],
        towns: [true, true, false, true],
        score: 50,
    };
    const next = sentry.stepSentry(state, 0.016, () => 0.5);
    assert.equal(next.wave, 2);
    assert.equal(next.score, 50 + 3 * 100 + 3 * 5);
    assert.deepEqual(next.ammo, [10, 10, 10]);
    assert.equal(next.toLaunch, sentry.waveWarheads(2));
    assert.ok(next.interlude > 0);
});
