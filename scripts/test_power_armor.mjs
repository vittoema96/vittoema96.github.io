import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));

let server;
let parse;
let update;
let normalizing;
let calculations;
let storage;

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
    normalizing = await load('features/character/save/normalize.ts');
    calculations = await load('features/character/calculations/characterCalculations.ts');
    storage = await load('features/character/save/saveFormat.ts');
});

after(async () => {
    await server?.close();
});

const item = (id, extra = {}) => ({ id, quantity: 1, mods: [], equipped: true, ...extra });

function withItems(items) {
    return update.applyUpdate(parse.createCharacter(), { items });
}

test('no frame worn: pieces are unmounted and there is no Power Armor', () => {
    const save = withItems([item('armorT60Helm')]);
    assert.equal(save.items[0].equipped, false);
    const character = calculations.calculateCharacter(save);
    assert.equal(character.powerArmor.worn, false);
    assert.deepEqual(character.powerArmor.pieces, {});
});

test('pieces on a worn frame show their health points per location', () => {
    const character = calculations.calculateCharacter(
        withItems([
            item('armorPowerArmorFrame'),
            item('armorT60ChestPiece', { armorDamage: 5 }),
            item('armorT60Arm', { side: 'left' }),
            item('armorT60Leg', { side: 'right', armorBroken: true }),
        ]),
    );
    const { worn, pieces } = character.powerArmor;
    assert.equal(worn, true);
    assert.equal(pieces.torso.maxHp, 21);
    assert.equal(pieces.torso.hp, 16);
    assert.equal(pieces.torso.broken, false);
    assert.equal(pieces.leftArm.hp, 10);
    assert.equal(pieces.rightArm, undefined);
    assert.equal(pieces.rightLeg.broken, true);
    assert.equal(pieces.head, undefined);
});

test('a piece at 0 HP is broken, and damage never goes below 0', () => {
    const character = calculations.calculateCharacter(
        withItems([item('armorPowerArmorFrame'), item('armorX01Helm', { armorDamage: 40 })]),
    );
    assert.equal(character.powerArmor.pieces.head.hp, 0);
    assert.equal(character.powerArmor.pieces.head.broken, true);
});

test('damaged pieces do not merge with intact ones, and the damage is saved', () => {
    const stacks = normalizing.normalizeStacks([
        item('armorT45Arm', { equipped: false }),
        item('armorT45Arm', { equipped: false, armorDamage: 3 }),
        item('armorT45Arm', { equipped: false }),
    ]);
    assert.equal(stacks.length, 2);
    assert.equal(stacks.find(s => !s.armorDamage).quantity, 2);

    const saved = storage.toStoredSave(withItems([item('armorT45Arm', { armorDamage: 3 })]));
    assert.equal(saved.items[0].armorDamage, 3);
    const reloaded = parse.loadSave(JSON.parse(JSON.stringify(saved)));
    assert.equal(reloaded.items[0].armorDamage, 3);
});

const ops = () => server.ssrLoadModule('/src/features/character/save/inventoryOps.ts');

function equipped(save, id) {
    return save.items.filter(i => i.id === id && i.equipped).length;
}

test('a piece cannot be worn without a frame, and none is carried: nothing changes', async () => {
    const { equipItem } = await ops();
    const save = withItems([item('armorT60Helm', { equipped: false })]);
    const helm = save.items.find(i => i.id === 'armorT60Helm');
    const after = update.applyUpdate(save, equipItem(save, helm.uid));
    assert.equal(equipped(after, 'armorT60Helm'), 0);
});

test('mounting a piece puts on a carried frame with it', async () => {
    const { equipItem } = await ops();
    const save = withItems([
        item('armorPowerArmorFrame', { equipped: false }),
        item('armorT60Helm', { equipped: false }),
    ]);
    const helm = save.items.find(i => i.id === 'armorT60Helm');
    const after = update.applyUpdate(save, equipItem(save, helm.uid));
    assert.equal(equipped(after, 'armorPowerArmorFrame'), 1);
    assert.equal(equipped(after, 'armorT60Helm'), 1);
});

test('taking the frame off unmounts the pieces, keeping their damage, dropping their side', async () => {
    const { unequipItem } = await ops();
    const save = withItems([
        item('armorPowerArmorFrame'),
        item('armorT60Helm', { armorDamage: 2 }),
        item('armorT60Arm', { side: 'left' }),
        item('armorT60Arm', { side: 'right' }),
    ]);
    const frame = save.items.find(i => i.id === 'armorPowerArmorFrame');
    const after = update.applyUpdate(save, unequipItem(save, frame.uid));
    const helm = after.items.find(i => i.id === 'armorT60Helm');
    assert.equal(helm.equipped, false);
    assert.equal(helm.armorDamage, 2);
    // Both arms off and sideless: one stack of 2
    const arms = after.items.filter(i => i.id === 'armorT60Arm');
    assert.deepEqual(
        arms.map(i => [i.quantity, i.equipped, i.side]),
        [[2, false, undefined]],
    );
});

test('NCR Salvaged pieces go on without a frame only with STR 9', () => {
    const base = parse.createCharacter();
    const weak = update.applyUpdate(base, {
        special: { strength: 8 },
        items: [item('armorNcrSalvagedPowerArmorHelm')],
    });
    assert.equal(equipped(weak, 'armorNcrSalvagedPowerArmorHelm'), 0);
    const strong = update.applyUpdate(base, {
        special: { strength: 9 },
        items: [item('armorNcrSalvagedPowerArmorHelm')],
    });
    assert.equal(equipped(strong, 'armorNcrSalvagedPowerArmorHelm'), 1);
    // Worn without a frame it is ordinary armor: no Power Armor HP
    assert.equal(calculations.calculateCharacter(strong).powerArmor.worn, false);
});

test('piece HP change between 0 and max; full HP saves no damage', async () => {
    const { changeArmorPieceHp } = await ops();
    let save = withItems([item('armorPowerArmorFrame'), item('armorT60Helm')]);
    const uid = save.items.find(i => i.id === 'armorT60Helm').uid;
    const helm = () => save.items.find(i => i.uid === uid);

    save = update.applyUpdate(save, changeArmorPieceHp(save, uid, -4));
    assert.equal(helm().armorDamage, 4);
    save = update.applyUpdate(save, changeArmorPieceHp(save, uid, -50));
    assert.equal(helm().armorDamage, 10);
    save = update.applyUpdate(save, changeArmorPieceHp(save, uid, 50));
    assert.equal(helm().armorDamage, undefined);
});

test('a critical hit marks the piece damaged until it is cleared', async () => {
    const { setArmorPieceBroken } = await ops();
    let save = withItems([item('armorPowerArmorFrame'), item('armorT60Helm')]);
    const uid = save.items.find(i => i.id === 'armorT60Helm').uid;
    save = update.applyUpdate(save, setArmorPieceBroken(save, uid, true));
    let head = calculations.calculateCharacter(save).powerArmor.pieces.head;
    assert.equal(head.broken, true);
    assert.equal(head.criticalHit, true);
    assert.equal(head.hp, 10);
    save = update.applyUpdate(save, setArmorPieceBroken(save, uid, false));
    head = calculations.calculateCharacter(save).powerArmor.pieces.head;
    assert.equal(head.broken, false);
    assert.equal(save.items.find(i => i.uid === uid).armorBroken, undefined);
});

test('clothing goes under Power Armor pieces, armor does not', async () => {
    const { equipItem } = await ops();
    let save = withItems([
        item('armorPowerArmorFrame'),
        item('armorT60ChestPiece'),
        item('armorBrotherhoodOfSteelUniform', { equipped: false }),
    ]);
    const uniform = save.items.find(i => i.id === 'armorBrotherhoodOfSteelUniform').uid;
    save = update.applyUpdate(save, equipItem(save, uniform));
    assert.equal(equipped(save, 'armorBrotherhoodOfSteelUniform'), 1);
    assert.equal(equipped(save, 'armorT60ChestPiece'), 1);
});

test('an intact piece replaces the DR of its location; a damaged one leaves the wearer', () => {
    const items = [
        item('armorPowerArmorFrame'),
        item('armorT60ChestPiece'),
        item('armorBrotherhoodOfSteelUniform'),
    ];
    const bare = calculations.calculateCharacter(withItems([])).locationsDR.torso;
    const intact = calculations.calculateCharacter(withItems(items)).locationsDR.torso;
    assert.equal(intact.physical - bare.physical, 9);
    assert.equal(intact.energy - bare.energy, 8);

    items[1] = item('armorT60ChestPiece', { armorBroken: true });
    const damaged = calculations.calculateCharacter(withItems(items)).locationsDR.torso;
    assert.equal(damaged.physical - bare.physical, 1);
    // Arms and legs: the uniform alone
    const arm = calculations.calculateCharacter(withItems(items)).locationsDR.leftArm;
    assert.equal(arm.physical - bare.physical, 1);
});

test('the worn frame and its pieces weigh nothing; carried, they weigh', () => {
    const weight = items => calculations.calculateCharacter(withItems(items)).currentWeight;
    const worn = weight([item('armorPowerArmorFrame'), item('armorT60ChestPiece')]);
    assert.equal(worn, 0);
    const carried = weight([
        item('armorPowerArmorFrame', { equipped: false }),
        item('armorT60ChestPiece', { equipped: false }),
    ]);
    assert.equal(carried, 85);
});

test('damaging a piece of a stack splits one off; repaired, it merges back', async () => {
    const { changeArmorPieceHp } = await ops();
    let save = withItems([item('armorT60Arm', { equipped: false, quantity: 2 })]);
    const uid = save.items[0].uid;
    save = update.applyUpdate(save, changeArmorPieceHp(save, uid, -3));
    const arms = save.items.filter(i => i.id === 'armorT60Arm');
    assert.deepEqual(
        arms.map(i => [i.quantity, i.armorDamage]).sort(),
        [
            [1, 3],
            [1, undefined],
        ].sort(),
    );
    const damaged = arms.find(i => i.armorDamage === 3);
    save = update.applyUpdate(save, changeArmorPieceHp(save, damaged.uid, 3));
    const merged = save.items.filter(i => i.id === 'armorT60Arm');
    assert.equal(merged.length, 1);
    assert.equal(merged[0].quantity, 2);
});

test('a piece saved unequipped with a side loses it on load', () => {
    const save = withItems([item('armorT60Arm', { equipped: false, side: 'left' })]);
    assert.equal(save.items[0].side, undefined);
});

test('a worn frame raises STR to 11 for tests, carry weight and melee damage', () => {
    const withStrength = (strength, items) =>
        calculations.calculateCharacter(
            update.applyUpdate(withItems(items), { special: { strength } }),
        );
    const frame = [item('armorPowerArmorFrame')];
    const weak = withStrength(5, frame);
    const unarmored = withStrength(11, []);
    assert.equal(weak.special.strength, 11);
    assert.equal(weak.maxWeight, unarmored.maxWeight);
    assert.deepEqual(weak.meleeDamage, unarmored.meleeDamage);
    // Stronger than the frame: their own STR (house rule)
    assert.equal(withStrength(12, frame).special.strength, 12);
    // Carried, not worn: their own STR
    assert.equal(
        withStrength(5, [item('armorPowerArmorFrame', { equipped: false })]).special.strength,
        5,
    );
});

test('a second frame takes the place of the worn one, keeping the pieces mounted', async () => {
    const { equipItem } = await ops();
    let save = withItems([
        item('armorPowerArmorFrame'),
        item('armorT60ChestPiece'),
        item('armorPowerArmorFrame', { equipped: false }),
    ]);
    const spare = save.items.find(i => i.id === 'armorPowerArmorFrame' && !i.equipped).uid;
    save = update.applyUpdate(save, equipItem(save, spare));
    assert.equal(equipped(save, 'armorPowerArmorFrame'), 1);
    assert.equal(equipped(save, 'armorT60ChestPiece'), 1);
});

test('armor does not go on a frame, even where there is no piece; clothing and backpacks do', async () => {
    const { equipItem } = await ops();
    let save = withItems([
        item('armorCombatLeg', { side: 'left' }),
        item('armorCombatHelmet'),
        item('armorBrotherhoodOfSteelUniform'),
        item('apparelBackpackSmall'),
        item('armorPowerArmorFrame', { equipped: false }),
        item('armorT60ChestPiece', { equipped: false }),
    ]);
    const frame = save.items.find(i => i.id === 'armorPowerArmorFrame').uid;
    save = update.applyUpdate(save, equipItem(save, frame));
    assert.equal(equipped(save, 'armorPowerArmorFrame'), 1);
    assert.equal(equipped(save, 'armorCombatLeg'), 0);
    assert.equal(equipped(save, 'armorCombatHelmet'), 0);
    assert.equal(equipped(save, 'armorBrotherhoodOfSteelUniform'), 1);
    assert.equal(equipped(save, 'apparelBackpackSmall'), 1);
    const piece = save.items.find(i => i.id === 'armorT60ChestPiece').uid;
    save = update.applyUpdate(save, equipItem(save, piece));
    assert.equal(equipped(save, 'armorT60ChestPiece'), 1);

    // The other way round: armor takes the frame off, and the pieces with it
    const helmet = save.items.find(i => i.id === 'armorCombatHelmet').uid;
    save = update.applyUpdate(save, equipItem(save, helmet));
    assert.equal(equipped(save, 'armorPowerArmorFrame'), 0);
    assert.equal(equipped(save, 'armorT60ChestPiece'), 0);
    assert.equal(equipped(save, 'armorCombatHelmet'), 1);
    assert.equal(calculations.calculateCharacter(save).powerArmor.worn, false);
});

function strong(items) {
    return update.applyUpdate(parse.createCharacter(), { special: { strength: 9 }, items });
}

test('an NCR Salvaged piece goes on a carried frame, or as plain armor when asked', async () => {
    const { equipItem } = await ops();
    const save = strong([
        item('armorPowerArmorFrame', { equipped: false }),
        item('armorNcrSalvagedPowerArmorHelm', { equipped: false }),
    ]);
    const helm = save.items.find(i => i.id === 'armorNcrSalvagedPowerArmorHelm').uid;

    const mounted = update.applyUpdate(save, equipItem(save, helm));
    assert.equal(equipped(mounted, 'armorPowerArmorFrame'), 1);
    assert.equal(equipped(mounted, 'armorNcrSalvagedPowerArmorHelm'), 1);

    const asArmor = update.applyUpdate(save, equipItem(save, helm, undefined, { asArmor: true }));
    assert.equal(equipped(asArmor, 'armorPowerArmorFrame'), 0);
    assert.equal(equipped(asArmor, 'armorNcrSalvagedPowerArmorHelm'), 1);
    assert.equal(calculations.calculateCharacter(asArmor).powerArmor.worn, false);
});

test('armor or taking the frame off removes every mounted piece, NCR Salvaged too', async () => {
    const { equipItem, unequipItem } = await ops();
    const save = strong([
        item('armorPowerArmorFrame'),
        item('armorNcrSalvagedPowerArmorHelm'),
        item('armorT60ChestPiece'),
        item('armorCombatLeg', { equipped: false }),
    ]);
    const frame = save.items.find(i => i.id === 'armorPowerArmorFrame').uid;
    const leg = save.items.find(i => i.id === 'armorCombatLeg').uid;
    for (const after of [
        update.applyUpdate(save, unequipItem(save, frame)),
        update.applyUpdate(save, equipItem(save, leg, 'left')),
    ]) {
        assert.equal(equipped(after, 'armorPowerArmorFrame'), 0);
        assert.equal(equipped(after, 'armorNcrSalvagedPowerArmorHelm'), 0);
        assert.equal(equipped(after, 'armorT60ChestPiece'), 0);
    }
});

test('NCR Salvaged worn as plain armor: other armor replaces only the piece in its way', async () => {
    const { equipItem } = await ops();
    let save = strong([
        item('armorNcrSalvagedPowerArmorHelm'),
        item('armorNcrSalvagedPowerArmorChestPiece'),
        item('armorCombatLeg', { equipped: false }),
        item('armorCombatHelmet', { equipped: false }),
    ]);
    const leg = save.items.find(i => i.id === 'armorCombatLeg').uid;
    save = update.applyUpdate(save, equipItem(save, leg, 'left'));
    const helmet = save.items.find(i => i.id === 'armorCombatHelmet').uid;
    save = update.applyUpdate(save, equipItem(save, helmet));
    assert.equal(equipped(save, 'armorCombatLeg'), 1);
    assert.equal(equipped(save, 'armorCombatHelmet'), 1);
    assert.equal(equipped(save, 'armorNcrSalvagedPowerArmorHelm'), 0);
    assert.equal(equipped(save, 'armorNcrSalvagedPowerArmorChestPiece'), 1);
});
