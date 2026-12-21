import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server, parse, calc, rules, companions, weaponStats, data;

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
    parse = await load('features/character/save/parseSave.ts');
    calc = await load('features/character/calculations/characterCalculations.ts');
    rules = await load('features/character/feats/rules.ts');
    companions = await load('features/character/companions.ts');
    weaponStats = await load('app/dice/useWeaponStats.ts');
    data = await load('data/index.ts');
});

after(async () => {
    await server?.close();
});

const special = {
    strength: 7,
    perception: 7,
    endurance: 7,
    charisma: 5,
    intelligence: 5,
    agility: 5,
    luck: 5,
};

test("version 8 moves an injury on all of Mr Handy's arms to the first arm", () => {
    const save = parse.loadSave({
        saveVersion: 7,
        origin: 'mrHandy',
        special,
        injuries: [
            { location: 'robotPartArms', treated: true },
            { location: 'robotPartBody', treated: false },
        ],
    });
    assert.deepEqual(save.injuries, [
        { location: 'robotPartArm1', treated: true },
        { location: 'robotPartBody', treated: false },
    ]);
    // Each arm holds its own injury
    const again = parse.loadSave({
        ...save,
        injuries: [...save.injuries, { location: 'robotPartArm3', treated: false }],
    });
    assert.equal(again.injuries.length, 3);
});

test('version 7 keeps the points assigned to a saved dog after the MIND baseline fix', () => {
    const save = parse.loadSave({
        saveVersion: 6,
        origin: 'survivor',
        level: 3,
        special,
        perks: ['perkDogmeat'],
        companions: {
            dog: {
                type: 'dog',
                special: { body: 5, mind: 4 },
                skills: { melee: 4, guns: 0, other: 0 },
                currentHp: 5,
                perks: [],
                items: [],
            },
        },
    });
    assert.deepEqual(save.companions.dog.special, { body: 5, mind: 5 });
    const character = calc.calculateCharacter(save);
    // Skills and the Bite come from the dog's profile, not from the save
    assert.deepEqual(character.companion.skills, { melee: 2, guns: 0, other: 1 });
    assert.equal(character.companion.items[0].id, 'weaponDogBite');
    assert.ok(data.allItems['weaponDogBite']);
    // Level 3: one BODY/MIND point, already assigned; no perk slot yet
    assert.deepEqual(companions.getCompanionAllocation(character.companion, 3), {
        specialPoints: 0,
        perkSlots: 0,
    });
    assert.deepEqual(companions.getCompanionAllocation(character.companion, 5), {
        specialPoints: 1,
        perkSlots: 1,
    });
});

test('Awareness adds Piercing only when the Aim was at a target within Close range', () => {
    const character = calc.calculateCharacter(
        parse.loadSave({ saveVersion: 7, origin: 'survivor', special, perks: ['perkAwareness'] }),
    );
    const pistol = data.allItems['weapon10mmPistol'];
    assert.deepEqual(rules.getAttackConditions(character, pistol), [
        { id: 'aimedCloseRange', requiresAim: true },
    ]);
    const piercing = attack =>
        rules
            .getWeaponEffects(character, pistol, attack)
            .find(effect => effect.effect === 'effectPiercing');
    assert.equal(piercing({ isAiming: true, conditions: [] }), undefined);
    assert.equal(piercing({ isAiming: false, conditions: ['aimedCloseRange'] }), undefined);
    assert.equal(piercing({ isAiming: true, conditions: ['aimedCloseRange'] })?.bonus, 1);
});

test('Adrenaline Rush: STR 10 on any STR test and in melee damage while injured', () => {
    const raw = parse.loadSave({
        saveVersion: 7,
        origin: 'survivor',
        special,
        perks: ['perkAdrenalineRush'],
        items: [{ id: 'weaponCombatKnife', quantity: 1, mods: [] }],
    });
    const healthy = calc.calculateCharacter(raw);
    const injured = calc.calculateCharacter({ ...raw, currentHp: healthy.maxHp - 1 });
    // A non-STR skill: the SPECIAL map still has STR 10 for a STR + Survival test
    assert.equal(rules.getRollSpecial(injured, { skillId: 'survival' }).strength, 10);
    assert.equal(rules.getRollSpecial(healthy, { skillId: 'survival' }).strength, 7);
    const knife = injured.items.find(item => item.id === 'weaponCombatKnife');
    const injuredStats = weaponStats.getWeaponStats(injured, knife);
    const healthyStats = weaponStats.getWeaponStats(healthy, knife);
    // STR 7 gives +1 CD of melee bonus, STR 10 gives +2
    assert.equal(injuredStats.damageBonus - healthyStats.damageBonus, 1);
});

test('a poison immunity makes poison resistance infinite', () => {
    const robot = calc.calculateCharacter(
        parse.loadSave({ saveVersion: 7, origin: 'mrHandy', special }),
    );
    assert.equal(robot.poisonResistance, Infinity);
    const snakeater = calc.calculateCharacter(
        parse.loadSave({
            saveVersion: 7,
            origin: 'survivor',
            special,
            perks: ['perkSnakeFancier'],
        }),
    );
    assert.equal(snakeater.poisonResistance, 2);
});

test('Infiltrator re-rolls 1d20 on Lockpick tests only', () => {
    const character = calc.calculateCharacter(
        parse.loadSave({
            saveVersion: 7,
            origin: 'survivor',
            special: { ...special, perception: 8 },
            perks: ['perkInfiltrator'],
        }),
    );
    assert.equal(rules.getFreeRerolls(character, undefined, { skillId: 'lockpick' }), 1);
    assert.equal(rules.getFreeRerolls(character, undefined, { skillId: 'science' }), 0);
});

test('Radicool: re-rolls on STR tests and melee CD by Radiation damage over max HP', () => {
    const raw = parse.loadSave({
        saveVersion: 7,
        origin: 'survivor',
        level: 12,
        special,
        perks: ['perkRadicool'],
        items: [{ id: 'weaponCombatKnife', quantity: 1, mods: [] }],
    });
    const { maxHp } = calc.calculateCharacter(raw);
    const at = fraction => calc.calculateCharacter({ ...raw, rads: Math.ceil(maxHp * fraction) });
    const knife = raw.items.find(item => item.id === 'weaponCombatKnife');
    const knifeData = data.allItems['weaponCombatKnife'];
    const pistolData = data.allItems['weapon10mmPistol'];
    for (const [fraction, level] of [
        [0, 0],
        [0.25, 1],
        [0.5, 2],
        [0.75, 3],
    ]) {
        const character = at(fraction);
        assert.equal(rules.getFreeRerolls(character, undefined, { special: 'strength' }), level);
        assert.equal(rules.getFreeRerolls(character, undefined, { special: 'agility' }), 0);
        assert.equal(rules.getDamageRatingBonus(character, knife, knifeData), level);
        assert.equal(rules.getDamageRatingBonus(character, knife, pistolData), 0);
    }
});
