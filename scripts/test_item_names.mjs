import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import i18next from 'i18next';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const readLocale = lang => JSON.parse(readFileSync(`${root}src/locales/${lang}.json`, 'utf8'));
let server, display, data, t, it;

before(async () => {
    server = await createServer({
        configFile: false,
        root,
        resolve: { alias: { '@': `${root}src` } },
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true, entries: [] },
    });
    display = await server.ssrLoadModule('/src/features/item/display.ts');
    data = await server.ssrLoadModule('/src/data/index.ts');
    it = readLocale('it');
    const i18n = i18next.createInstance();
    await i18n.init({
        fallbackLng: 'en',
        resources: { en: { translation: readLocale('en') }, it: { translation: it } },
        interpolation: { escapeValue: false },
    });
    t = { en: i18n.getFixedT('en'), it: i18n.getFixedT('it') };
});

after(async () => {
    await server?.close();
});

const name = (id, mods, lang = 'it') =>
    display.getDisplayName({ id, quantity: 1, equipped: false, mods }, t[lang]);
const moddable = () => Object.values(data.allItems).filter(item => item.AVAILABLE_MODS?.length > 0);

test('Italian mod names agree with the gender of the item', () => {
    assert.equal(name('weaponLaserGun', ['modMaximizedCapacitor']), 'Pistola Laser Massimizzata');
    assert.equal(
        name('weaponGatlingLaser', ['modMaximizedCapacitorGatlingLaser']),
        'Laser Gatling Massimizzato',
    );
    assert.equal(name('weaponLaserGun', ['modMaximizedCapacitor'], 'en').includes('['), false);
    assert.equal(name('weaponAxe', ['modRobotBuiltIn']), 'Ascia Integrata');
    assert.equal(name('weaponFlamer', ['modRobotBuiltIn']), 'Lanciafiamme Integrato');
});

test('a stock that turns a pistol into a rifle also changes the gender', () => {
    const stock = data.weapon.weaponLaserGun.AVAILABLE_MODS.find(
        id => data.allItems[id].CATEGORY === 'modSlotStock',
    );
    const mods = [stock, 'modMaximizedCapacitor'];
    for (const order of [mods, mods.toReversed()]) {
        const label = name('weaponLaserGun', order);
        assert.match(label, /^Fucile Laser/);
        assert.match(label, /Massimizzato/);
    }
});

test('no item and mod pair shows an unresolved ending', () => {
    const stocks = Object.values(data.allItems).filter(mod => mod.CATEGORY === 'modSlotStock');
    for (const item of moddable()) {
        const itemStocks = stocks.filter(({ ID }) => item.AVAILABLE_MODS.includes(ID));
        for (const mod of item.AVAILABLE_MODS) {
            for (const mods of [[mod], ...itemStocks.map(({ ID }) => [ID, mod])]) {
                for (const lang of ['en', 'it']) {
                    assert.doesNotMatch(
                        name(item.ID, mods, lang),
                        /[[\]](?!\+)|\//,
                        `${item.ID} ${mods}`,
                    );
                }
            }
        }
    }
});

test('Italian names ending in "a" are marked feminine', () => {
    // Masculine compounds, and a plural whose mods do not agree
    const exceptions = ['Spruzza', 'Lancia-Plasma', 'Braccia'];
    for (const { ID } of moddable()) {
        const [noun] = it[ID].split(' ');
        if (noun.endsWith('a') && !exceptions.includes(noun)) {
            assert.equal(it[`${ID}Gender`], 'f', `${ID}: ${it[ID]}`);
        }
    }
});
