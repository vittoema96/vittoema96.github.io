import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server, parse, calc, rules, rollOptions, companions, weaponStats, data;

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
    rollOptions = await load('features/character/feats/rollOptions.ts');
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
    assert.deepEqual(rules.getRollConditions(character, { itemData: pistol }), [
        { id: 'aimedCloseRange', requiresAim: true, sources: ['perkAwareness'] },
    ]);
    // Only attacks: a skill test has no target to aim at
    assert.deepEqual(rules.getRollConditions(character, { skillId: 'smallGuns' }), []);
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

test('Hoarder and Hot Blooded lower SPECIAL for everything derived, not for allocation', () => {
    const load = extra =>
        calc.calculateCharacter(
            parse.loadSave({ saveVersion: 9, origin: 'survivor', special, ...extra }),
        );
    const plain = load({});
    const hoarder = load({ traits: ['traitHoarder'] });
    assert.deepEqual(hoarder.special, plain.special);
    for (const stat of Object.keys(plain.special)) {
        assert.equal(hoarder.effectiveSpecial[stat], plain.special[stat] - 1);
    }
    assert.equal(hoarder.initiative, plain.initiative - 2);
    assert.equal(hoarder.maxHp, plain.maxHp - 2);
    assert.equal(hoarder.maxLuck, plain.maxLuck - 1);
    // +12.5 of the trait, -5 of the lost STR
    assert.equal(hoarder.maxWeight, plain.maxWeight + 7.5);
    // Carrying 160 lbs (80 units) or more: no penalty
    const loaded = load({
        traits: ['traitHoarder'],
        items: [{ id: 'weaponMinigun', quantity: 6, mods: [] }],
    });
    assert.ok(loaded.currentWeight >= 80, `weight ${loaded.currentWeight}`);
    assert.deepEqual(loaded.effectiveSpecial, plain.special);

    const hurt = { currentHp: 1 };
    const hot = load({ traits: ['traitHotBlooded'], ...hurt });
    assert.equal(hot.initiative, load(hurt).initiative - 4);
    assert.equal(hot.maxHp, plain.maxHp);
    const agile = { special: { ...special, agility: 10 } };
    assert.equal(load({ ...agile, ...hurt }).defense, 2);
    assert.equal(load({ ...agile, ...hurt, traits: ['traitHotBlooded'] }).defense, 1);
});

test('"counts as" SPECIAL comes after the additions: Adrenaline Rush over Hoarder is 10', () => {
    const injured = calc.calculateCharacter(
        parse.loadSave({
            saveVersion: 9,
            origin: 'survivor',
            special,
            perks: ['perkAdrenalineRush'],
            traits: ['traitHoarder'],
            currentHp: 1,
        }),
    );
    assert.equal(rules.getRollSpecial(injured, { skillId: 'athletics' }).strength, 10);
    assert.equal(injured.effectiveSpecial.strength, special.strength - 1);
});

test('complication ranges add up, "on a 19 or 20" included', () => {
    const delta = traits =>
        rules.getRollComplicationModifiers(
            calc.calculateCharacter(
                parse.loadSave({ saveVersion: 9, origin: 'survivor', special, traits }),
            ),
            { itemData: data.allItems['weaponCombatKnife'], skillId: 'meleeWeapons' },
        ).thresholdDelta;
    assert.equal(delta(['traitHeavyHanded']), -1);
    assert.equal(delta(['traitHeavyHanded', 'traitBuiltToDestroy']), -2);
    assert.equal(delta(['traitHeavyHanded', 'traitJinxed']), -3);
});

test('a negative max HP bonus never takes max HP below 1', () => {
    const character = calc.calculateCharacter(
        parse.loadSave({ saveVersion: 9, origin: 'survivor', special, maxHpBonus: -99 }),
    );
    assert.equal(character.maxHp, 1);
});

test('Laser Musket and Assaultron Head: a capacitor adds a shot, worth the damage it prints', () => {
    // [weapon, mod, shots at full charge, CD at full charge] as in the manuals
    for (const [weapon, mods, shots, damage] of [
        ['weaponLaserMusket', [], 2, 5],
        ['weaponLaserMusket', ['modThreeCrankCapacitor'], 3, 6],
        ['weaponLaserMusket', ['modSixCrankCapacitor'], 6, 9],
        ['weaponAssaultronHead', ['modCapacitorMkIii'], 3, 6],
        ['weaponAssaultronHead', ['modCapacitorMkVi'], 6, 9],
    ]) {
        const stats = weaponStats.getWeaponStats(
            calc.calculateCharacter(
                parse.loadSave({ saveVersion: 9, origin: 'survivor', special }),
            ),
            { id: weapon, quantity: 1, equipped: false, mods },
        ).itemData;
        assert.equal(1 + Number(stats.FIRE_RATE), shots, `${weapon} ${mods}`);
        assert.equal(stats.DAMAGE_RATING + Number(stats.FIRE_RATE), damage, `${weapon} ${mods}`);
    }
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

// SPECIAL high enough for the requirements of any perk
const featCharacter = perks =>
    calc.calculateCharacter(
        parse.loadSave({
            saveVersion: 10,
            origin: 'survivor',
            level: 30,
            special: Object.fromEntries(Object.keys(special).map(key => [key, 10])),
            perks,
            // Rare perks work only once their book was read
            unlockedRarePerks: perks,
        }),
    );
const NO_OPTIONS = {
    isAiming: false,
    isSneakAttack: false,
    conditions: [],
    hitLocation: undefined,
};

test('a chosen hit location adds 1 to the difficulty unless a perk says no', () => {
    const difficulty = (perks, weaponId, attack) =>
        rules.getHitLocationDifficulty(featCharacter(perks), data.allItems[weaponId], {
            isAiming: false,
            conditions: [],
            ...attack,
        });
    const rifle = 'weaponHuntingRifle';
    assert.equal(difficulty([], rifle, {}), 0);
    assert.equal(difficulty([], rifle, { hitLocation: 'head' }), 1);
    // Center Mass: ranged, Torso only
    assert.equal(difficulty(['perkCenterOfMass'], rifle, { hitLocation: 'torso' }), 0);
    assert.equal(difficulty(['perkCenterOfMass'], rifle, { hitLocation: 'head' }), 1);
    assert.equal(
        difficulty(['perkCenterOfMass'], 'weaponCombatKnife', { hitLocation: 'torso' }),
        1,
    );
    // Hobbler: either leg, any attack
    for (const hitLocation of ['leftLeg', 'rightLeg']) {
        assert.equal(difficulty(['perkHobbler'], 'weaponCombatKnife', { hitLocation }), 0);
    }
    assert.equal(difficulty(['perkHobbler'], rifle, { hitLocation: 'leftArm' }), 1);
    // Sniper: aimed, two-handed and Accurate
    const accurate = {
        ...data.allItems[rifle],
        QUALITIES: ['qualityTwoHanded', 'qualityAccurate'],
    };
    const sniper = (itemData, isAiming) =>
        rules.getHitLocationDifficulty(featCharacter(['perkSniper']), itemData, {
            isAiming,
            conditions: [],
            hitLocation: 'head',
        });
    assert.equal(sniper(accurate, true), 0);
    assert.equal(sniper(accurate, false), 1);
    assert.equal(sniper({ ...accurate, QUALITIES: ['qualityAccurate'] }, true), 1);
    assert.equal(sniper({ ...accurate, QUALITIES: ['qualityTwoHanded'] }, true), 1);
});

test('a chosen hit location gives Debilitating with Enforcer and Stun with Paralyzing Palm', () => {
    const attack = hitLocation => ({ isAiming: false, conditions: [], hitLocation });
    const qualities = (weaponId, hitLocation) =>
        rules.getAttackQualities(
            featCharacter(['perkEnforcer']),
            data.allItems[weaponId],
            attack(hitLocation),
        );
    const shotgun = 'weaponCombatShotgun';
    assert.deepEqual(qualities(shotgun, 'head'), ['qualityDebilitating']);
    assert.deepEqual(qualities(shotgun, undefined), []);
    assert.deepEqual(qualities('weaponHuntingRifle', 'head'), []);

    const stuns = (weaponId, hitLocation) =>
        rules
            .getWeaponEffects(
                featCharacter(['perkParalyzingPalm']),
                data.allItems[weaponId],
                attack(hitLocation),
            )
            .some(({ effect }) => effect === 'effectStun');
    assert.equal(stuns('weaponUnarmedStrike', 'torso'), true);
    assert.equal(stuns('weaponUnarmedStrike', undefined), false);
    assert.equal(stuns('weaponCombatKnife', 'torso'), false);
});

test('roll options say what they give, from the rules themselves', () => {
    const itemData = data.allItems['weaponHuntingRifle'];
    const weapon = { item: { id: 'weaponHuntingRifle', quantity: 1, mods: [] }, itemData };
    const gives = (perks, on, off = {}) =>
        rollOptions.compareRollOptions(
            featCharacter(perks),
            { skillId: 'smallGuns', special: 'agility', weapon },
            { ...NO_OPTIONS, ...off },
            { ...NO_OPTIONS, ...off, ...on },
        );
    const nothing = { rerolls: 0, difficulty: 0, damageDice: 0, gained: [] };
    assert.deepEqual(gives([], { isAiming: true }), { ...nothing, rerolls: 1 });
    assert.deepEqual(gives(['perkEntomologist'], { conditions: ['targetInsect'] }), {
        ...nothing,
        gained: [{ id: 'effectPiercing', rank: 1 }],
    });
    assert.deepEqual(gives(['perkGlowSight', 'perkGlowSight'], { conditions: ['targetGlowing'] }), {
        ...nothing,
        damageDice: 2,
    });
    // A sneak attack gives Vicious, or +2 CD when the attack already has it (Hunter)
    const vicious = { ...nothing, gained: [{ id: 'effectVicious' }] };
    assert.deepEqual(gives([], { isSneakAttack: true }), vicious);
    assert.deepEqual(
        gives(['perkHunter'], { isSneakAttack: true }, { conditions: ['targetMutatedAnimal'] }),
        { ...nothing, damageDice: 2 },
    );
    assert.deepEqual(gives(['perkHunter'], { conditions: ['targetMutatedAnimal'] }), vicious);
    // Without the perk the condition does nothing
    assert.deepEqual(gives([], { conditions: ['targetInsect', 'targetGlowing'] }), nothing);
    // Center Mass on the Torso: a re-roll and no extra difficulty
    assert.deepEqual(gives(['perkCenterOfMass'], { hitLocation: 'torso' }), {
        ...nothing,
        rerolls: 1,
    });
    assert.deepEqual(gives([], { hitLocation: 'torso' }), { ...nothing, difficulty: 1 });
});

test('Smooth Talker and Terrifying Presence re-roll only when their condition is confirmed', () => {
    const character = featCharacter(['perkSmoothTalker', 'perkTerrifyingPresence']);
    const offered = skillId => rules.getRollConditions(character, { skillId }).map(({ id }) => id);
    assert.deepEqual(offered('speech'), ['opposedTest', 'threatening']);
    assert.deepEqual(offered('barter'), ['opposedTest']);
    assert.deepEqual(offered('sneak'), []);
    const rerolls = (skillId, conditions) =>
        rules.getFreeRerolls(character, undefined, { skillId, conditions });
    assert.equal(rerolls('speech', []), 0);
    assert.equal(rerolls('barter', ['opposedTest']), 1);
    assert.equal(rerolls('barter', ['threatening']), 0);
    assert.equal(rerolls('speech', ['opposedTest', 'threatening']), 2);
});

test('conditions that give a re-roll or damage apply only to their rolls and only when ticked', () => {
    const offered = (character, roll) => rules.getRollConditions(character, roll).map(c => c.id);
    const rerolls = (character, { itemData, ...roll }, conditions) =>
        rules.getFreeRerolls(character, itemData, { ...roll, conditions });
    const damage = (character, itemData, conditions) =>
        rules.getDamageRatingBonus(
            character,
            { id: itemData.ID, quantity: 1, mods: [] },
            itemData,
            false,
            conditions,
        );
    const rifle = data.allItems['weaponHuntingRifle'];
    const knife = data.allItems['weaponCombatKnife'];
    const shot = { itemData: rifle, skillId: 'smallGuns', special: 'agility' };
    const stab = { itemData: knife, skillId: 'meleeWeapons', special: 'strength' };
    const charm = { skillId: 'speech', special: 'charisma' };
    const barter = { skillId: 'barter', special: 'charisma' };
    const write = { skillId: 'speech', special: 'intelligence' };
    const jump = { skillId: 'athletics', special: 'agility' };
    const lift = { skillId: 'athletics', special: 'strength' };
    const heal = { skillId: 'medicine', special: 'intelligence' };
    const dogOwner = perks => {
        const character = featCharacter(['perkDogmeat']);
        return { ...character, companion: { ...character.companion, perks } };
    };

    // [condition, character, rolls with a re-roll, rolls without the row, damage per weapon]
    const table = [
        ['targetChosenGender', ['perkBlackWidowLadyKiller'], [charm, barter], [write], [1, 1]],
        ['targetMutatedHuman', ['perkClassFreak'], [charm, barter], [write, shot], [0, 0]],
        ['targetRobot', ['perkMechanicalMenace'], [charm, barter], [write, shot], [0, 0]],
        ['movedIntoReach', ['perkBlitz'], [stab], [shot, charm], [0, 0]],
        ['movedIntoReach', ['perkBlitz', 'perkBlitz'], [stab], [shot, charm], [0, 1]],
        ['treatingInjury', ['perkMedic'], [heal], [charm, shot], [0, 0]],
        ['pressureTrap', ['perkLightStep'], [jump], [lift, shot], [0, 0]],
        ['targetVulnerable', ['perkTenderizer', 'perkTenderizer'], [], [charm], [2, 2]],
        ['targetSurprised', Array(3).fill('perkFollowThrough'), [], [charm], [3, 3]],
    ].map(([id, perks, ...rest]) => [id, featCharacter(perks), ...rest]);
    const small = { ...featCharacter([]), traits: ['traitSmallFrame'] };
    table.push(['balanceOrContortion', small, [jump], [lift, shot], [0, 0]]);
    const soulful = dogOwner(['companionPerkSoulfulEyes']);
    table.push(['companionAssists', soulful, [charm], [barter, write, shot], [0, 0]]);

    for (const [id, character, on, off, [shotDice, stabDice]] of table) {
        for (const roll of on) {
            assert.ok(offered(character, roll).includes(id), `${id}: row missing`);
            assert.equal(rerolls(character, roll, [id]), 1, `${id}: re-roll`);
            assert.equal(rerolls(character, roll, []), 0, `${id}: re-roll without the tick`);
        }
        for (const roll of off) {
            assert.ok(!offered(character, roll).includes(id), `${id}: row on the wrong roll`);
            // A tick left from before the SPECIAL changed does nothing
            assert.equal(rerolls(character, roll, [id]), 0, `${id}: re-roll on the wrong roll`);
        }
        const base = [rifle, knife].map(weapon => damage(character, weapon, []));
        assert.deepEqual(
            [rifle, knife].map((weapon, i) => damage(character, weapon, [id]) - base[i]),
            [shotDice, stabDice],
            `${id}: damage`,
        );
    }
    // Attacks get the damage only, not the re-roll of the CHA tests
    const widow = featCharacter(['perkBlackWidowLadyKiller']);
    assert.ok(offered(widow, shot).includes('targetChosenGender'));
    assert.equal(rerolls(widow, { ...shot, special: 'charisma' }, ['targetChosenGender']), 0);
    // A companion without the perk offers nothing
    assert.deepEqual(offered(dogOwner([]), charm), []);
});
