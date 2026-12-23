import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let server, recipes, crafting, schema, data;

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
    recipes = await load('features/crafting/recipes.ts');
    crafting = await load('features/crafting/crafting.ts');
    schema = await load('features/character/save/saveFormat.ts');
    data = await load('data/index.ts');
});

after(async () => {
    await server?.close();
});

const COMMON = 'miscCommonJunkMaterials';
const UNCOMMON = 'miscUncommonJunkMaterials';
const RARE = 'miscRareJunkMaterials';

const character = (extra = {}) =>
    schema.RawCharacterSchema.parse({
        saveVersion: schema.SAVE_VERSION,
        origin: 'vaultDweller',
        level: 3,
        ...extra,
    });

const stack = (id, quantity, extra = {}) => ({ id, quantity, mods: [], equipped: false, ...extra });
const recipe = id => recipes.getAllRecipes().find(entry => entry.id === id);
const count = (items, id) =>
    items.filter(item => item.id === id).reduce((sum, item) => sum + item.quantity, 0);

test('the Complexity table gives the Core p.213 materials', () => {
    const table = complexity =>
        Object.fromEntries(
            recipes.getComplexityMaterials(complexity).map(({ id, quantity }) => [id, quantity]),
        );
    assert.deepEqual(table(1), { [COMMON]: 2 });
    assert.deepEqual(table(2), { [COMMON]: 3 });
    assert.deepEqual(table(3), { [COMMON]: 4, [UNCOMMON]: 2 });
    assert.deepEqual(table(5), { [COMMON]: 6, [UNCOMMON]: 4, [RARE]: 2 });
    assert.deepEqual(table(7), { [COMMON]: 8, [UNCOMMON]: 6, [RARE]: 4 });
    assert.deepEqual(table(9), table(7));
    assert.deepEqual(table(0), table(1));
});

test('item recipes come from the data, mod recipes from the mods', () => {
    const stimpak = recipe('recipeChemStimpak');
    assert.equal(stimpak.kind, 'item');
    assert.equal(stimpak.station, 'stationChemistry');
    assert.deepEqual(stimpak.ingredients, [
        { id: RARE, quantity: 2 },
        { id: 'drinkBloodPack', quantity: 1 },
        { id: COMMON, quantity: 1 },
    ]);
    assert.deepEqual(recipe('recipeAmmoSyringerMindCloud').ingredients, [
        { id: UNCOMMON, quantity: 2 },
        { id: RARE, quantity: 5 },
        { id: 'drinkPurifiedWater', quantity: 1 },
    ]);

    const mod = data.mod.modButtressed;
    const buttressed = recipes.getModRecipe('modButtressed');
    assert.equal(buttressed.kind, 'mod');
    assert.equal(buttressed.station, 'stationArmor');
    assert.equal(buttressed.complexity, mod.COMPLEXITY);
    assert.equal(buttressed.rarity, 'uncommon');
    assert.deepEqual(buttressed.perks, [{ perk: 'perkArmorer', rank: 1 }]);
    assert.deepEqual(buttressed.ingredients, recipes.getComplexityMaterials(mod.COMPLEXITY));
    assert.equal(recipes.getModRecipe('modChargingBarrels').station, 'stationWeapons');
    assert.equal(recipes.getModRecipe('modChargingBarrels').complexity, 7);
    assert.equal(recipes.getModRecipe('modMrHandyArm'), undefined);
    assert.equal(recipes.getModRecipe('modRobotStandardPlating'), undefined);

    for (const entry of recipes.getAllRecipes()) {
        assert.ok(data.allItems[entry.result], `${entry.id} result exists`);
        for (const { id } of entry.ingredients) {
            assert.ok(data.allItems[id], `${entry.id} ${id}`);
        }
    }
});

test('the crafting tab lists item recipes by station', () => {
    assert.equal(recipes.CRAFTING_STATIONS.length, 7);
    assert.ok(recipes.getAllRecipes().every(entry => entry.kind === 'item'));
    const withRecipes = recipes.CRAFTING_STATIONS.filter(
        station => recipes.getStationRecipes(station).length > 0,
    );
    assert.deepEqual(withRecipes, ['stationNone', 'stationChemistry', 'stationCooking']);
    // The cooking station is built without a workbench (Core p.216)
    assert.deepEqual(
        recipes.getStationRecipes('stationNone').map(entry => entry.result),
        ['miscCookingStation'],
    );
    for (const entry of recipes.getStationRecipes('stationCooking')) {
        assert.equal(entry.station, 'stationCooking');
    }
});

test('difficulty is Complexity minus the skill rank, never below 0', () => {
    const stimpak = recipe('recipeChemStimpak'); // complexity 3, Science
    const skills = science => ({ ...character().skills, science });
    assert.equal(crafting.getCraftDifficulty(stimpak, skills(0)), 3);
    assert.equal(crafting.getCraftDifficulty(stimpak, skills(2)), 1);
    assert.equal(crafting.getCraftDifficulty(stimpak, skills(5)), 0);
});

test('common recipes are known, uncommon ones need their perks, rare ones their perk', () => {
    const known = (id, perks = []) => crafting.isRecipeKnown(recipe(id), perks);
    assert.equal(known('recipeChemStimpak'), true);
    assert.equal(known('recipeChemAntibiotics'), false);
    assert.equal(known('recipeChemAntibiotics', ['perkChemist']), true);
    assert.equal(
        known('recipeWeaponPlasmaGrenade', ['perkDemolitionExpert', 'perkScience']),
        false,
    );
    assert.equal(
        known('recipeWeaponPlasmaGrenade', [
            'perkDemolitionExpert',
            'perkScience',
            'perkScience',
            'perkScience',
        ]),
        true,
    );
    assert.deepEqual(
        crafting.getMissingPerks(recipe('recipeWeaponPlasmaGrenade'), ['perkScience']),
        [
            { perk: 'perkDemolitionExpert', rank: 1 },
            { perk: 'perkScience', rank: 3 },
        ],
    );
    assert.equal(known('recipeFoodNoodleCup'), true, 'GM recipes stay craftable');
    assert.equal(crafting.needsGm(recipe('recipeFoodNoodleCup')), true);
    assert.equal(crafting.needsGm(recipe('recipeChemSuperChemMkI')), false);
    assert.equal(crafting.needsGm(recipe('recipeChemStimpak')), false);
    assert.equal(known('recipeChemSuperChemMkI'), false);
    assert.equal(known('recipeChemSuperChemMkI', ['perkBrawlingChemist']), true);
});

test('only plain, unequipped, ungranted stacks count as ingredients', () => {
    const items = [
        stack('drinkBloodPack', 2),
        stack('drinkBloodPack', 1, { customName: 'Spare' }),
        stack('drinkBloodPack', 5, { grantedBy: 'perkSomething' }),
        stack('weaponFragGrenade', 1, { equipped: true }),
        stack('weaponFragGrenade', 2, { mods: ['modSomething'] }),
    ];
    assert.equal(crafting.getOwnedQuantity(items, 'drinkBloodPack'), 3);
    assert.equal(crafting.getOwnedQuantity(items, 'weaponFragGrenade'), 0);
});

test('the status tells what is missing and whether it can be crafted', () => {
    const save = character({
        items: [stack(RARE, 2), stack('drinkBloodPack', 1)],
    });
    const status = crafting.getRecipeStatus(recipe('recipeChemStimpak'), save);
    assert.deepEqual(status.ingredients, [
        { id: RARE, required: 2, owned: 2 },
        { id: 'drinkBloodPack', required: 1, owned: 1 },
        { id: COMMON, required: 1, owned: 0 },
    ]);
    assert.equal(status.known, true);
    assert.equal(status.hasIngredients, false);
    assert.equal(status.canCraft, false);

    const ready = { ...save, items: [...save.items, stack(COMMON, 4)] };
    assert.equal(crafting.getRecipeStatus(recipe('recipeChemStimpak'), ready).canCraft, true);

    const modSave = character({ items: [stack(COMMON, 20), stack(UNCOMMON, 20)] });
    const modStatus = crafting.getRecipeStatus(recipes.getModRecipe('modTempered'), modSave);
    assert.equal(modStatus.hasIngredients, true);
    assert.equal(modStatus.canCraft, false, 'mod recipes are not craftable yet');
});

test('a successful craft spends the ingredients across stacks and adds the result', () => {
    const save = character({
        items: [
            stack('drinkDirtyWater', 1),
            stack('drinkDirtyWater', 1, { customName: 'Puddle' }),
            stack('drinkDirtyWater', 4),
            stack('drinkPurifiedWater', 1),
        ],
    });
    const result = crafting.craftItem(save, recipe('recipeDrinkPurifiedWater'), true);
    assert.equal(count(result.items, 'drinkDirtyWater'), 3);
    assert.equal(count(result.items, 'drinkPurifiedWater'), 2);
    assert.equal(result.items.filter(item => item.id === 'drinkPurifiedWater').length, 1);
    assert.ok(!result.items.some(item => item.customName === 'Puddle'));
    assert.equal(count(save.items, 'drinkDirtyWater'), 6, 'the save is not mutated');
});

test('a failed craft spends the ingredients only at a chemistry or cooking station', () => {
    const save = character({ items: [stack('drinkDirtyWater', 3)] });
    const failed = crafting.craftItem(save, recipe('recipeDrinkPurifiedWater'), false);
    assert.equal(count(failed.items, 'drinkDirtyWater'), 0);
    assert.equal(count(failed.items, 'drinkPurifiedWater'), 0);
    assert.equal(crafting.consumesOnFailure(recipe('recipeChemStimpak')), true);
    assert.equal(crafting.consumesOnFailure(recipes.getModRecipe('modTempered')), false);
});

test('nothing changes for missing ingredients, unknown recipes or mod recipes', () => {
    const save = character({ items: [stack('drinkDirtyWater', 2)] });
    assert.equal(crafting.craftItem(save, recipe('recipeDrinkPurifiedWater'), true), null);
    const rich = character({ items: [stack(COMMON, 50), stack(UNCOMMON, 50), stack(RARE, 50)] });
    assert.equal(crafting.craftItem(rich, recipe('recipeWeaponFragGrenade'), true), null);
    assert.equal(crafting.craftItem(rich, recipes.getModRecipe('modTempered'), true), null);
    const inactive = { ...rich, perks: ['perkDemolitionExpert'] }; // PER 6 and LCK 6 not met
    assert.equal(crafting.craftItem(inactive, recipe('recipeWeaponFragGrenade'), true), null);
    const expert = {
        ...inactive,
        special: { ...rich.special, perception: 6, luck: 6 },
    };
    assert.equal(
        count(
            crafting.craftItem(expert, recipe('recipeWeaponFragGrenade'), true).items,
            'weaponFragGrenade',
        ),
        1,
    );
});
