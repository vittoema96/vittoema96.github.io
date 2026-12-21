import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));

let server;
let npc;
let library;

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
    npc = await load('features/overseer/npc.ts');
    library = await load('features/overseer/combatLibrary.ts');
});

after(async () => {
    await server?.close();
});

test('creature HP, initiative and grades follow the Corebook', () => {
    const creature = { ...npc.createNpcPreset('a'), body: 6, mind: 4, level: 5 };
    assert.deepEqual(npc.getNpcRuleStats(creature), {
        maxHp: 11,
        initiative: 10,
        defense: 1,
        luckPoints: 0,
        meleeBonus: 0,
    });
    assert.equal(npc.getNpcRuleStats({ ...creature, grade: 'mighty' }).maxHp, 22);
    assert.equal(npc.getNpcRuleStats({ ...creature, grade: 'legendary' }).maxHp, 33);
    // A character grade on a creature reads as normal
    assert.equal(npc.getNpcRuleStats({ ...creature, grade: 'major' }).maxHp, 11);
});

test('character stats: Mister Handy (Notable, level 6)', () => {
    const handy = {
        ...npc.createNpcPreset('h', 'character'),
        grade: 'notable',
        level: 6,
        special: {
            strength: 6,
            perception: 7,
            endurance: 5,
            charisma: 5,
            intelligence: 7,
            agility: 6,
            luck: 4,
        },
        skills: { meleeWeapons: 3, energyWeapons: 3 },
        tags: ['meleeWeapons'],
    };
    const stats = npc.getNpcStats(handy);
    assert.equal(stats.maxHp, 15);
    // PER + AGI + 2 (Notable); the printed block says 17, which no rule gives
    assert.equal(stats.initiative, 15);
    assert.equal(stats.luckPoints, 2);
    assert.equal(stats.meleeBonus, 0);
    // STR + Melee Weapons: TN 9, critical up to the Tag skill's rank
    const test = npc.getNpcTest(handy, 'strength', 'meleeWeapons');
    assert.equal(test.targetNumber, 9);
    assert.equal(test.critMax, 3);
    assert.equal(npc.getNpcTest(handy, 'perception', 'energyWeapons').critMax, 1);
    // Overrides win over the rules
    assert.equal(npc.getNpcStats({ ...handy, hp: 20 }).maxHp, 20);
});

test('creature attacks: Melee and Guns are Tag skills, Guns "–" cannot shoot', () => {
    const creature = { ...npc.createNpcPreset('c'), body: 7, mind: 5, melee: 3, guns: null };
    assert.deepEqual(npc.getNpcAttackTest('creature', 'unarmed'), {
        attribute: 'body',
        skill: 'melee',
    });
    assert.deepEqual(npc.getNpcAttackTest('creature', 'energyWeapons'), {
        attribute: 'mind',
        skill: 'guns',
    });
    const bite = npc.getNpcTest(creature, 'body', 'melee');
    assert.equal(bite.targetNumber, 10);
    assert.equal(bite.critMax, 3);
    assert.equal(npc.getNpcTest(creature, 'mind', 'guns').unavailable, true);
    assert.equal(npc.getNpcTest(creature, 'mind', 'other').critMax, 1);
});

test('damage dice: melee bonus and letting rip', () => {
    const rifle = {
        name: 'x',
        isCustom: true,
        mods: [],
        category: 'smallGuns',
        damage: 5,
        damageTypes: ['physical'],
        fireRate: 2,
        effects: [],
        qualities: [],
    };
    const options = { meleeBonus: 2, letRip: false };
    assert.equal(npc.getNpcDamageDice(rifle, options), 5);
    assert.equal(npc.getNpcDamageDice(rifle, { ...options, letRip: true }), 7);
    const gatling = { ...rifle, qualities: ['qualityGatling'] };
    assert.equal(npc.getNpcDamageDice(gatling, { ...options, letRip: true }), 9);
    const club = { ...rifle, category: 'meleeWeapons', fireRate: 0 };
    assert.equal(npc.getNpcDamageDice(club, options), 7);
    assert.deepEqual(
        [0, 1, 2, 3].map(n => npc.getBoughtDiceCost(n)),
        [0, 1, 3, 6],
    );
});

test('library parsing keeps good entries and drops broken ones', () => {
    const parsed = library.parseCombatLibrary({
        presets: [{ id: 'p1', name: 'Raider', skills: { smallGuns: 2, bogus: 3 }, tags: ['x'] }, 7],
        arsenal: [{ key: 'k', weaponId: 'weaponPipeBoltAction' }, { key: 'z' }],
        lastPresetId: 'p1',
    });
    assert.equal(parsed.presets.length, 1);
    assert.deepEqual(parsed.presets[0].skills, { smallGuns: 2 });
    assert.deepEqual(parsed.presets[0].tags, []);
    assert.equal(parsed.presets[0].kind, 'creature');
    assert.equal(parsed.arsenal.length, 1);
    // Entries saved before weapon mods read as unmodded
    assert.deepEqual(parsed.arsenal[0].mods, []);
    assert.deepEqual(library.parseCombatLibrary('garbage'), library.emptyLibrary());
});

test('a database weapon is in the arsenal once per set of mods', () => {
    const entry = { key: 'k', weaponId: 'w', mods: ['modA', 'modB'] };
    assert.equal(npc.isSameArsenalWeapon(entry, 'w', ['modB', 'modA']), true);
    assert.equal(npc.isSameArsenalWeapon(entry, 'w', ['modA']), false);
    assert.equal(npc.isSameArsenalWeapon(entry, 'other', ['modA', 'modB']), false);
    assert.equal(npc.isSameArsenalWeapon({ key: 'c', custom: {} }, 'w', []), false);
});

test('damage resistance by location: zones first, the whole body otherwise', () => {
    const preset = {
        ...npc.createNpcPreset('z', 'character'),
        dr: { physical: 1, energy: 0, radiation: 0, poison: 0 },
        drZones: [
            {
                locations: ['head', 'torso'],
                dr: { physical: 3, energy: 2, radiation: 0, poison: 0 },
            },
            // Not a humanoid location, and an empty zone: both ignored
            {
                locations: ['robotPartWheel'],
                dr: { physical: 9, energy: 9, radiation: 9, poison: 9 },
            },
        ],
    };
    assert.equal(npc.getNpcDr(preset, 'head').physical, 3);
    assert.equal(npc.getNpcDr(preset, 'leftLeg').physical, 1);
    assert.equal(npc.getDrZones(preset).length, 1);
    assert.equal(npc.getNpcDr({ ...preset, anatomy: 'securitron' }, 'robotPartWheel').physical, 9);
});

test('presets saved before DR zones read with the whole-body DR only', () => {
    const parsed = library.parseCombatLibrary({
        presets: [{ id: 'p', dr: { physical: 2, energy: 1, radiation: 0, poison: 0 } }],
    });
    assert.equal(parsed.presets[0].anatomy, 'humanoid');
    assert.deepEqual(parsed.presets[0].drZones, []);
    assert.equal(parsed.presets[0].dr.physical, 2);
});

test('creatures and companions count Melee and Guns as Specialties, not Other', async () => {
    const companion = await server.ssrLoadModule('/src/features/character/model/companion.ts');
    assert.deepEqual(['melee', 'guns', 'other'].map(companion.isCreatureSpecialty), [
        true,
        true,
        false,
    ]);
    const creature = { ...npc.createNpcPreset('c'), melee: 3, guns: 2, other: 4 };
    assert.equal(npc.getNpcTest(creature, 'body', 'melee').critMax, 3);
    assert.equal(npc.getNpcTest(creature, 'mind', 'other').critMax, 1);
});
