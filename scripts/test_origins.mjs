import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server, parse, calc, rules, equipment, update, specialties, saveFormat, ops;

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
    update = await load('features/character/save/applyUpdate.ts');
    saveFormat = await load('features/character/save/saveFormat.ts');
    calc = await load('features/character/calculations/characterCalculations.ts');
    equipment = await load('features/character/calculations/equipment.ts');
    specialties = await load('features/character/calculations/specialties.ts');
    rules = await load('features/character/feats/rules.ts');
    ops = await load('features/character/save/inventoryOps.ts');
});

after(async () => {
    await server?.close();
});

const load = (origin, traits = [], extra = {}) =>
    parse.loadSave({ saveVersion: saveFormat.SAVE_VERSION, origin, traits, ...extra });
const ids = items => items.map(item => item.id).toSorted();
const weapons = items => items.filter(item => item.id.startsWith('weapon'));
const parts = items => items.filter(item => item.id.startsWith('robotPart'));
const bonusSkills = origin => {
    const { traits, origin: definition } = calc.calculateCharacter(load(origin));
    return specialties
        .calculateSpecialtyPoints([], definition, [], traits)
        .bonus.map(({ remaining, skills }) => [remaining, skills.toSorted()]);
};

test('robots get their built-in weapons: no weight, one arm, no gun bash, no empty entries', () => {
    const cases = {
        assaultron: ['weaponAssaultronHead', 'weaponSelfDestruct'],
        protectron: ['weaponSelfDestruct'],
        robobrain: ['weaponMesmetron'],
        securitron: ['weaponLaserGun', 'weaponRobotClaw', 'weaponSubmachineGun'],
    };
    for (const [origin, expected] of Object.entries(cases)) {
        const raw = load(origin);
        assert.deepEqual(ids(weapons(raw.items)), expected, origin);
        const character = calc.calculateCharacter(raw);
        assert.deepEqual(ids(character.items), ids(raw.items), origin);
        assert.equal(character.currentWeight, 0, origin);
        for (const item of weapons(raw.items)) {
            const data = equipment.getModifiedItemData(item);
            assert.ok(data.QUALITIES.includes('qualityRobotOnly'), item.id);
            assert.ok(!data.QUALITIES.includes('qualityTwoHanded'), item.id);
        }
    }
});

test('Protectron, Robobrain and Assaultron choose their arms', () => {
    assert.equal(calc.calculateCharacter(load('protectron')).origin.numberOfTraits, 2);
    assert.equal(calc.calculateCharacter(load('robobrain')).origin.numberOfTraits, 2);
    assert.equal(calc.calculateCharacter(load('assaultron')).origin.numberOfTraits, 2);

    const protectron = load('protectron', ['traitRobotArmLaserClaw', 'traitRobotArmLaserClaw']);
    assert.equal(protectron.items.filter(i => i.id === 'weaponLaserGun').length, 2);
    assert.equal(protectron.items.filter(i => i.id === 'weaponRobotClaw').length, 2);

    const robobrain = load('robobrain', ['traitRobotArmSmokeClaw', 'traitRobotArmSledgehammer']);
    assert.deepEqual(ids(weapons(robobrain.items)), [
        'weaponMesmetron',
        'weaponRobotClaw',
        'weaponSledgehammer',
        'weaponSmokeClaw',
    ]);
    const hammer = robobrain.items.find(i => i.id === 'weaponSledgehammer');
    assert.ok(!equipment.getModifiedItemData(hammer).QUALITIES.includes('qualityTwoHanded'));

    // Every arm of the Settler's Guide packs: one weapon each, without Two-Handed or weight
    for (const [trait, id] of [
        ['traitRobotArmAxe', 'weaponAxe'],
        ['traitRobotArmBaton', 'weaponBaton'],
        ['traitRobotArmRailwayRifle', 'weaponRailwayRifle'],
        ['traitRobotArmSledgehammer', 'weaponSledgehammer'],
    ]) {
        const raw = load('protectron', ['traitRobotArmClaw', trait]);
        assert.deepEqual(
            ids(weapons(raw.items)),
            [id, 'weaponRobotClaw', 'weaponSelfDestruct'].toSorted(),
        );
        const data = equipment.getModifiedItemData(raw.items.find(i => i.id === id));
        assert.ok(!data.QUALITIES.includes('qualityTwoHanded'), id);
        assert.equal(calc.calculateCharacter(raw).currentWeight, 0, id);
    }

    // Construction claws replace the Assaultron's claws, one arm at a time
    const assaultronArms = traits =>
        load('assaultron', traits)
            .items.map(i => i.id)
            .filter(id => id.endsWith('Claw'))
            .toSorted();
    const construction = 'traitRobotArmConstructionClaws';
    assert.deepEqual(assaultronArms([construction, construction]), [
        'weaponConstructionClaw',
        'weaponConstructionClaw',
    ]);
    assert.deepEqual(assaultronArms([construction, 'traitRobotArmLaserClaw']), [
        'weaponConstructionClaw',
        'weaponRobotClaw',
    ]);

    // A Robobrain arm does nothing on another origin
    const other = calc.calculateCharacter(load('securitron', ['traitRobotArmFlamer']));
    assert.ok(!other.items.some(i => i.id === 'weaponFlamer'));
});

test('Assaultron claws deal 4 CD and Self-Destruct uses Endurance', () => {
    const character = calc.calculateCharacter(load('assaultron', ['traitRobotArmClaw']));
    const claw = character.items.find(i => i.id === 'weaponRobotClaw');
    const clawData = equipment.getModifiedItemData(claw);
    assert.equal(clawData.DAMAGE_RATING + rules.getDamageRatingBonus(character, claw, clawData), 4);
    const head = character.items.find(i => i.id === 'weaponAssaultronHead');
    const headData = equipment.getModifiedItemData(head);
    assert.equal(rules.getDamageRatingBonus(character, head, headData), 0);
    assert.equal(equipment.getSpecialForWeapon(headData), 'perception');
    const blast = character.items.find(i => i.id === 'weaponSelfDestruct');
    assert.equal(equipment.getSpecialForWeapon(equipment.getModifiedItemData(blast)), 'endurance');
});

test('version 9 makes old granted robot weapons built-in, keeps their mods, drops empty entries', () => {
    const save = parse.loadSave({
        saveVersion: 8,
        origin: 'securitron',
        items: [
            {
                id: 'weaponLaserGun',
                quantity: 1,
                mods: ['modAutomaticBarrel', 'modBeamFocuser'],
                grantedBy: 'traitMarkISecuritron_armAttachments',
            },
            { id: 'weaponLaserGun', quantity: 1, mods: [] },
            { id: 'head', quantity: 1, equipped: true, mods: ['modRobotStandardPlating'] },
        ],
    });
    assert.ok(!save.items.some(i => i.id === 'head'));
    const lasers = save.items.filter(i => i.id === 'weaponLaserGun');
    assert.deepEqual(lasers.find(i => i.grantedBy).mods.toSorted(), [
        'modAutomaticBarrel',
        'modBeamFocuser',
        'modRobotBuiltIn',
    ]);
    assert.deepEqual(lasers.find(i => !i.grantedBy).mods, []);
    // A later update does not bring the empty entries back
    assert.ok(!update.applyUpdate(save, { level: 2 }).items.some(i => i.id === 'head'));
});

test('Outcast and Minuteman get a bonus tag skill from their list', () => {
    assert.deepEqual(bonusSkills('brotherhoodOutcast'), [
        [1, ['energyWeapons', 'repair', 'science']],
    ]);
    assert.deepEqual(bonusSkills('minutemen'), [[1, ['energyWeapons', 'smallGuns']]]);
});

test('Child of Atom has an extra perk and 1 Radiation resistance everywhere', () => {
    const { perks, traits, origin, locationsDR } = calc.calculateCharacter(load('childOfAtom'));
    assert.equal(rules.getPerkSlotCount(1, perks, traits, origin), 2);
    for (const dr of Object.values(locationsDR)) {
        assert.deepEqual(dr, { physical: 0, energy: 0, radiation: 1 });
    }
});

test('Chairmen re-roll CHA skill tests, Followers re-roll Speech', () => {
    const rerolls = (character, roll) => rules.getFreeRerolls(character, undefined, roll);
    const speech = { skillId: 'speech', special: 'charisma' };
    const chairman = calc.calculateCharacter(load('threeFamilies', ['traitFamilyChairmen']));
    assert.equal(rerolls(chairman, speech), 1);
    assert.equal(rerolls(chairman, { skillId: 'science', special: 'intelligence' }), 0);
    const omerta = calc.calculateCharacter(load('threeFamilies', ['traitFamilyOmertas']));
    assert.equal(rerolls(omerta, speech), 0);
    const follower = calc.calculateCharacter(load('followerOfTheApocalypse'));
    assert.equal(rerolls(follower, speech), 1);
    assert.equal(rerolls(follower, { skillId: 'barter', special: 'charisma' }), 0);
});

test('Luck buttons: caches and non-violence spend a point, the Vault experiment gives one back', () => {
    const cost = (origin, id) => {
        const action = rules.getManualActions(calc.calculateCharacter(load(origin))).get(id);
        return action.luckCost;
    };
    assert.equal(cost('enclaveRemnant', 'traitHiddenHunted_supplyCaches'), 1);
    assert.equal(cost('followerOfTheApocalypse', 'traitTryingToMakeADifference_nonViolence'), 1);
    assert.equal(cost('vaultDweller', 'traitVaultKid_experiment'), -1);
});

test('robots have their own body parts with standard plating', () => {
    const humanoid = ['robotPartHead', 'robotPartHumanoidArms', 'robotPartLegs', 'robotPartTorso'];
    const cases = {
        assaultron: humanoid,
        protectron: humanoid,
        robobrain: humanoid,
        securitron: ['robotPartHead', 'robotPartHumanoidArms', 'robotPartTorso', 'robotPartWheel'],
        mrHandy: ['robotPartArms', 'robotPartBody', 'robotPartOptics', 'robotPartThrusters'],
        synth: [],
        minutemen: [],
    };
    for (const [origin, expected] of Object.entries(cases)) {
        const raw = load(origin);
        assert.deepEqual(ids(parts(raw.items)), expected, origin);
        const { locationsDR } = calc.calculateCharacter(raw);
        for (const [location, dr] of Object.entries(locationsDR)) {
            const physical = expected.length > 0 ? 2 : 0;
            assert.equal(dr.physical, physical, `${origin} ${location}`);
            assert.equal(dr.energy, 0, `${origin} ${location}`);
        }
    }
    assert.deepEqual(
        Object.keys(calc.calculateCharacter(load('securitron')).locationsDR).toSorted(),
        ['head', 'leftArm', 'rightArm', 'robotPartWheel', 'torso'],
    );
});

test('robot armor covers both arms; plating changes on every part and counts its weight once', () => {
    let save = load('securitron');
    const baseWeight = calc.calculateCharacter(save).maxWeight;
    const arms = save.items.find(i => i.id === 'robotPartHumanoidArms');
    save = update.applyUpdate(
        save,
        ops.setRobotPlating(
            save,
            arms.uid,
            ['modRobotMisterGutsyPlating', 'modRobotFactoryArmorArms'],
            'modRobotMisterGutsyPlating',
        ),
    );
    const { locationsDR, maxWeight } = calc.calculateCharacter(save);
    assert.deepEqual([locationsDR.leftArm.physical, locationsDR.leftArm.energy], [3, 3]);
    assert.deepEqual([locationsDR.rightArm.physical, locationsDR.rightArm.energy], [3, 3]);
    const wheel = locationsDR.robotPartWheel;
    assert.deepEqual([wheel.physical, wheel.energy], [2, 2]);
    assert.equal(maxWeight, baseWeight - 5);
});

test('changing origin hides the parts of the old body and keeps their mods', () => {
    let save = load('protectron');
    const legs = save.items.find(i => i.id === 'robotPartLegs');
    const mods = ['modRobotStandardPlating', 'modRobotFactoryArmorThrusters'];
    save = update.applyUpdate(save, ops.setItemMods(save, legs.uid, mods, 1));
    save = update.applyUpdate(save, { origin: 'securitron' });
    assert.ok(!calc.calculateCharacter(save).items.some(i => i.id === 'robotPartLegs'));
    save = update.applyUpdate(save, { origin: 'protectron' });
    const back = calc.calculateCharacter(save).items.filter(i => i.id === 'robotPartLegs');
    assert.deepEqual(
        back.map(i => i.mods),
        [mods],
    );
    assert.equal(calc.calculateCharacter(save).locationsDR.leftLeg.physical, 3);
});

test('a Protectron takes two robot modules, the other robots three', () => {
    const max = origin => {
        const { perks, traits, origin: definition } = calc.calculateCharacter(load(origin));
        return rules.getMaxRobotModules(perks, traits, definition);
    };
    assert.equal(max('protectron'), 2);
    for (const origin of ['assaultron', 'robobrain', 'securitron', 'mrHandy']) {
        assert.equal(max(origin), 3, origin);
    }
});

test('version 9 moves the leg injuries of a Securitron to its wheel', () => {
    const injured = (origin, injuries) =>
        parse.loadSave({ saveVersion: 8, origin, items: [], injuries }).injuries;
    const legs = [
        { location: 'leftLeg', treated: true },
        { location: 'head', treated: false },
        { location: 'rightLeg', treated: false },
    ];
    assert.deepEqual(injured('securitron', legs), [
        { location: 'head', treated: false },
        { location: 'robotPartWheel', treated: false },
    ]);
    assert.deepEqual(injured('protectron', legs), legs);
});
