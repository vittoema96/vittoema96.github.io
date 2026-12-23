import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const chrome =
    process.env.CHROME_PATH ??
    [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
    ].find(existsSync);
const root = fileURLToPath(new URL('../', import.meta.url));
const entryPath = '/__ui_regressions__/entry.jsx';
const entryId = join(root, entryPath);
const mapLayoutPath = '/__ui_regressions__/map-layout.jsx';
const mapLayoutId = join(root, mapLayoutPath);
const caseNames = [
    'Companion edits preserve perks after switching companion and character',
    'The d20 roll pays the shot once and self-ammo consumes only the selected instance',
    'Burst reservations disable incompatible actions and are paid only once',
    'Failed burst payment keeps the dialog open and can be cancelled',
    'Deferred actions recheck resources including reserved burst ammo',
    'Close validation uses the latest burst selection during the animation',
    'Each burst target costs a Gatling 10 rounds, and only affordable targets are offered',
    'Gun Fu on a Gatling costs 10 rounds and respects the rounds reserved by Burst',
    'Item edits compose with purchases and sales using latest inventory and currencies',
    'Deferred side selection preserves inventory changes and the opposite armor side',
    'Robot plating confirmation preserves intervening items, currency and other part mods',
    'Robot module edits and renaming preserve one saved part after origin changes',
    'New companion edits preserve defaults, name, HP and consecutive SPECIAL changes',
    'Manual feats are implemented in lists and selectors, with actions only while effective',
    'Mother Wasteland confirms once, preserves latest luck and does not charge on cancel',
    'Mother Wasteland does not open without enough luck',
    'Rite of Passage refunds an effect using latest luck and maximum',
    'Rite of Passage ignores non-effects and cancellation',
    'Mysterious Stranger preserves its roller stats and pays only once on the first roll',
    'Mounted maps and region selectors react to persisted settings changes',
    'Map unlocking and deferred deletion preserve the latest location codes',
    'Maps and settings fit responsive panels while preserving map interactions and tab scrolling',
    'Theme metadata follows the selected primary color on changes and startup',
    'Old display effect setting migrates to scan lines, flicker and glow',
    'Quick Hands adds 2 to the Fire Rate, also from 0',
    'A sneak attack with a Vicious weapon rolls 2 more dice',
    'Thrown weapons buy damage dice with AP, mines do not',
    'A d20 attack needs ammo and the damage roll pays only the extra shots',
    'The d20 popup keeps the options of every attack apart from those of perks',
    'A skill test offers the conditions of its perks',
    'A condition tied to a SPECIAL disappears with it and its tick gives nothing',
    'Selling starts at 25% of the list price, buying at 100%',
];

const mapLayoutFixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import '/src/styles/index.css';
import '/src/locales/i18n.ts';
import App from '/src/app/shell/App.tsx';
import { CharacterProvider } from '/src/app/character/CharacterContext.tsx';
import { PopupProvider } from '/src/app/shell/PopupContext.tsx';
import { TooltipProvider } from '/src/shared/ui/TooltipContext.tsx';
import { useSaveStore } from '/src/app/character/useSaveStore.ts';
import { UISettingsManager } from '/src/services/UISettingsManager.ts';

window.mapLayoutErrors = [];
window.addEventListener('error', event => window.mapLayoutErrors.push(event.error?.stack ?? event.message));
window.addEventListener('unhandledrejection', event => window.mapLayoutErrors.push(String(event.reason)));
UISettingsManager.setRegion('mojave');
UISettingsManager.applyAll();
useSaveStore.getState().importSlot(0, { origin: 'survivor', mapCodes: ['g00d'] });
useSaveStore.getState().setActiveSlot(0);
createRoot(document.getElementById('root')).render(
    <React.StrictMode><CharacterProvider><TooltipProvider><PopupProvider>
        <App />
    </PopupProvider></TooltipProvider></CharacterProvider></React.StrictMode>
);
`;

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import translations from '/src/locales/en.json';
import '/src/styles/index.css';
import { CharacterProvider, useCharacter } from '/src/app/character/CharacterContext.tsx';
import { PopupProvider, usePopup } from '/src/app/shell/PopupContext.tsx';
import { TooltipProvider } from '/src/shared/ui/TooltipContext.tsx';
import { useSaveStore } from '/src/app/character/useSaveStore.ts';
import { mod } from '/src/data/index.ts';
import { createDefaultCompanion } from '/src/features/character/companions.ts';
import CompanionTab from '/src/app/companion/CompanionTab.tsx';
import D20Popup from '/src/app/dice/D20Popup.tsx';
import D6Popup from '/src/app/dice/D6Popup.tsx';
import TradeItemPopup from '/src/app/inventory/TradeItemPopup.tsx';
import ModifyItemPopup from '/src/app/inventory/ModifyItemPopup.tsx';
import ItemCard from '/src/app/inventory/cards/ItemCard.tsx';
import { useItemManagement } from '/src/app/inventory/useItemManagement.ts';
import { useInventoryActions } from '/src/app/inventory/useInventoryActions.ts';
import { setItemMods } from '/src/features/character/save/inventoryOps.ts';
import PerkList from '/src/app/feats/PerkList.tsx';
import TraitList from '/src/app/feats/TraitList.tsx';
import { PerkSelectionPopup, TraitSelectionPopup } from '/src/app/feats/FeatSelectionPopup.tsx';
import MapTab from '/src/app/map/MapTab.tsx';
import SettingsTab from '/src/app/settings/SettingsTab.tsx';
import { commonwealthMarkers } from '/src/features/map/commonwealthMarkers.ts';
import { UISettingsManager, THEMES } from '/src/services/UISettingsManager.ts';

await i18next.use(initReactI18next).init({
    lng: 'en', resources: { en: { translation: translations } },
});
const app = createRoot(document.getElementById('root'));
const pause = () => new Promise(resolve => setTimeout(resolve, 30));
const item = (id, extra = {}) => ({ id, quantity: 1, mods: [], equipped: false, ...extra });
const character = (extra = {}) => ({
    origin: 'survivor', level: 30, currentLuck: 8,
    special: { strength: 8, perception: 8, endurance: 8, charisma: 8, intelligence: 8, agility: 10, luck: 8 },
    ...extra,
});
let context, popup, itemManagement, inventoryActions, closed = 0, alerts = [];
const runtimeErrors = [];
window.alert = message => alerts.push(message);
window.addEventListener('error', e => runtimeErrors.push(e.error?.stack ?? e.message));
window.addEventListener('unhandledrejection', e => runtimeErrors.push(String(e.reason)));
Math.random = () => 0.4;

function check(value, message) {
    if (!value) throw new Error(message);
}
async function waitFor(predicate, message) {
    for (let attempt = 0; attempt < 100; attempt++) {
        if (predicate()) return;
        await pause();
    }
    throw new Error(message);
}
function Bridge() {
    context = useCharacter();
    popup = usePopup();
    itemManagement = useItemManagement();
    inventoryActions = useInventoryActions();
    return null;
}
function mount(view, props = {}) {
    app.render(<React.StrictMode><CharacterProvider><TooltipProvider><PopupProvider>
        <Bridge />
        {view === 'companion' && <CompanionTab />}
        {view === 'd6' && <D6Popup {...props} onClose={() => { closed++; mount('empty'); }} />}
        {view === 'd20' && <D20Popup {...props} onClose={() => { closed++; mount('empty'); }} />}
        {view === 'trade' && <TradeItemPopup {...props} onClose={() => { closed++; mount('empty'); }} />}
        {view === 'modify' && <ModifyItemPopup {...props} onClose={() => { closed++; mount('empty'); }} />}
        {view === 'apparel' && <ItemCard {...props} />}
        {view === 'feats' && <><PerkList /><TraitList /></>}
        {view === 'perk-selection' && <PerkSelectionPopup prev={undefined} onSelect={() => {}} onClose={() => mount('empty')} />}
        {view === 'trait-selection' && <TraitSelectionPopup prev={undefined} onSelect={() => {}} onClose={() => mount('empty')} />}
        {view === 'map-settings' && <>
            <div hidden><SettingsTab /></div>
            <main className="map-panel"><MapTab /></main>
        </>}
    </PopupProvider></TooltipProvider></CharacterProvider></React.StrictMode>);
}
async function reset(raw, view, props) {
    app.render(null);
    await pause();
    alerts = [];
    closed = 0;
    Math.random = () => 0.4;
    useSaveStore.getState().importSlot(0, character(raw));
    useSaveStore.getState().setActiveSlot(0);
    mount(view, props);
    await pause();
}
function raw() {
    const state = useSaveStore.getState();
    return state.slots[state.activeSlot];
}
function select(input, value) {
    check(input, 'Missing select');
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return pause();
}
// Companion tab: "+" on the perk list, then the perk's row in the picker
async function addCompanionPerk(perkId) {
    const add = document.querySelector('.tabContent .add-row-button');
    check(add, 'Missing companion perk add button');
    add.click();
    await pause();
    const row = [...document.querySelectorAll('dialog [role="button"]')]
        .find(r => r.textContent.trim().startsWith(i18next.t(perkId)));
    check(row, 'Missing companion perk in the picker: ' + perkId);
    row.click();
    await pause();
}
function changeInput(input, value) {
    check(input, 'Missing input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return pause();
}
function gunFu() {
    return [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Gun Fu');
}
function burstStepper() {
    return [...document.querySelectorAll('dialog:first-of-type .stepper')]
        .find(s => s.getAttribute('aria-label') === i18next.t('effectBurst'));
}
function burstValue() {
    return Number(burstStepper()?.querySelector('.stepper__value')?.firstChild?.textContent);
}
async function setBurst(value) {
    const stepper = burstStepper();
    check(stepper, 'Missing burst stepper');
    for (let guard = 0; guard < 10 && burstValue() !== value; guard++) {
        const [decrement, increment] = stepper.querySelectorAll('button');
        (burstValue() < value ? increment : decrement).click();
        await pause();
    }
}
async function finishClose(dialog, button = dialog.querySelector('button.btn--cancel')) {
    button.click();
    dialog.dispatchEvent(new Event('animationend', { bubbles: true }));
    await pause();
}
/** Counts the warning popups (showAlert) on screen and closes them. */
async function takeAlerts() {
    const warnings = [...document.querySelectorAll('dialog')].filter(d =>
        d.querySelector('.popup__title')?.textContent === i18next.t('warning'));
    for (const dialog of warnings) await finishClose(dialog);
    return warnings.length + alerts.splice(0).length;
}
async function activateFeat(label) {
    const button = [...document.querySelectorAll('.perk-action-button')]
        .find(b => b.title === i18next.t(label));
    check(button, 'Missing manual action: ' + label);
    button.click();
    await pause();
    return document.querySelector('dialog:last-of-type');
}
async function setupBurst(quantity = 1) {
    await reset({
        perks: ['perkGunFu'],
        items: [item('weaponAssaultRifle'), item('ammo556mm', { quantity })],
    }, 'd6', { usingItem: item('weaponAssaultRifle') });
    document.querySelector('dialog:first-of-type button.btn--primary').click();
    await pause();
    await setBurst(1);
}
const cases = [
    async () => {
        const dog = { ...createDefaultCompanion('dog'), perks: [] };
        const eyebot = { ...createDefaultCompanion('eyebot'), perks: ['companionPerkASenseForDanger'] };
        await reset({
            perks: ['perkDogmeat', 'perkRobotWrangler'],
            companions: { dog, eyebot }, activeCompanionId: 'dog',
        }, 'companion');
        await select(document.querySelector('select'), 'eyebot');
        await addCompanionPerk('companionPerkCoordinated');
        check(JSON.stringify(raw().companions.eyebot.perks) === JSON.stringify([
            'companionPerkASenseForDanger', 'companionPerkCoordinated',
        ]), 'Switching companion lost a saved perk');
        check(raw().companions.dog.perks.length === 0, 'Another companion was overwritten');
        context.importSlot(1, character({
            perks: ['perkRobotWrangler'],
            companions: { eyebot: { ...eyebot, perks: ['companionPerkCoordinated'] } },
            activeCompanionId: 'eyebot',
        }));
        context.setActiveSlot(1);
        await pause();
        await addCompanionPerk('companionPerkASenseForDanger');
        check(JSON.stringify(raw().companions.eyebot.perks) === JSON.stringify([
            'companionPerkCoordinated', 'companionPerkASenseForDanger',
        ]), 'Switching character reused the previous companion state');
    },
    async () => {
        const selected = item('weaponNukeMine', { customName: 'Selected mine' });
        await reset({
            items: [item(selected.id, { customName: 'Other mine', quantity: 2 }), selected],
        }, 'd20', { skillId: 'explosives', usingItem: selected });
        check(document.querySelector('[data-cost="ammo"]').textContent.includes('1 → 0'), 'Ammo availability combined different configurations');
        const roll = document.querySelector('dialog:first-of-type button.btn--primary');
        roll.click();
        roll.click();
        await pause();
        check(!raw().items.some(i => i.customName === 'Selected mine'), 'Selected mine was not consumed');
        check(raw().items.find(i => i.customName === 'Other mine')?.quantity === 2, 'Another stack was consumed');
        await finishClose(document.querySelector('dialog'));
        check(closed === 1, 'Self-ammo dialog failed to close');
    },
    async () => {
        await setupBurst();
        check(gunFu().disabled, 'Gun Fu ignored reserved ammo');
        gunFu().click();
        await pause();
        check(raw().items.find(i => i.id === 'ammo556mm')?.quantity === 1, 'Disabled action spent ammo');
        const dialog = document.querySelector('dialog');
        const close = dialog.querySelector('button.btn--cancel');
        close.click();
        close.click();
        dialog.dispatchEvent(new Event('animationend', { bubbles: true }));
        await pause();
        check(closed === 1, 'Repeated close completed more than once');
        check(!raw().items.some(i => i.id === 'ammo556mm'), 'Burst was not paid exactly once');
    },
    async () => {
        await setupBurst();
        context.updateCharacter(prev => ({ items: prev.items.filter(i => i.id !== 'ammo556mm') }));
        await pause();
        check(burstValue() === 1, 'Unpaid burst was silently reset in the UI');
        const dialog = document.querySelector('dialog');
        await finishClose(dialog);
        check(dialog.open && closed === 0, 'Failed payment hid or removed the dialog');
        check((await takeAlerts()) === 1, 'Failed payment did not notify the user');
        await setBurst(0);
        const cancel = new Event('cancel', { cancelable: true });
        dialog.dispatchEvent(cancel);
        check(cancel.defaultPrevented && dialog.open, 'Escape bypassed the close lifecycle');
        dialog.dispatchEvent(new Event('animationend', { bubbles: true }));
        await pause();
        check(closed === 1 && !dialog.isConnected, 'Cancelling burst did not allow closing');
    },
    async () => {
        await setupBurst(2);
        check(!gunFu().disabled, 'Funded action was disabled');
        gunFu().click();
        await pause();
        context.updateCharacter(prev => ({
            items: prev.items.map(i => i.id === 'ammo556mm' ? { ...i, quantity: 1 } : i),
        }));
        await pause();
        let confirm = document.querySelector('dialog:last-of-type');
        await finishClose(confirm, confirm.querySelector('button.btn--primary'));
        check((await takeAlerts()) === 1, 'Deferred confirmation did not recheck the reservation');
        check(raw().items.find(i => i.id === 'ammo556mm')?.quantity === 1, 'Failed action consumed ammo');
        await setBurst(0);
        check(!gunFu().disabled, 'Failed action consumed its usage');
        gunFu().click();
        await pause();
        confirm = document.querySelector('dialog:last-of-type');
        await finishClose(confirm, confirm.querySelector('button.btn--primary'));
        check(!raw().items.some(i => i.id === 'ammo556mm'), 'Confirmed action did not spend ammo');
        await finishClose(document.querySelector('dialog'));
        check(closed === 1, 'D6 did not close after a successful confirmation');
    },
    async () => {
        await setupBurst();
        const dialog = document.querySelector('dialog');
        dialog.querySelector('button.btn--cancel').click();
        await setBurst(0);
        dialog.dispatchEvent(new Event('animationend', { bubbles: true }));
        await pause();
        check(closed === 1, 'Updated close validation did not finish closing');
        check(raw().items.find(i => i.id === 'ammo556mm')?.quantity === 1, 'Stale close callback charged a cancelled burst');
    },
    async () => {
        await reset({
            items: [item('weaponMinigun'), item('ammo5mmRounds', { quantity: 15 })],
        }, 'd6', { usingItem: item('weaponMinigun') });
        document.querySelector('dialog:first-of-type button.btn--primary').click();
        await pause();
        const [, increment] = burstStepper().querySelectorAll('button');
        await setBurst(1);
        check(burstValue() === 1, 'Affordable Gatling burst was refused');
        check(increment.disabled, 'A burst target was offered without 10 rounds for it');
        const note = i18next.t('rollBurstCost', { ammo: 10 });
        check(document.querySelector('dialog').textContent.includes(note), 'Burst row shows the wrong cost');
        await finishClose(document.querySelector('dialog'));
        check(closed === 1, 'Gatling burst did not close');
        check(raw().items.find(i => i.id === 'ammo5mmRounds')?.quantity === 5, 'Gatling burst did not cost 10 rounds');
    },
    async () => {
        await reset({
            perks: ['perkGunFu'],
            items: [item('weaponMinigun'), item('ammo5mmRounds', { quantity: 19 })],
        }, 'd6', { usingItem: item('weaponMinigun') });
        document.querySelector('dialog:first-of-type button.btn--primary').click();
        await pause();
        check(!gunFu().disabled, 'Affordable Gun Fu was disabled');
        await setBurst(1);
        check(gunFu().disabled, 'Gun Fu could spend the rounds reserved by Burst');
        await setBurst(0);
        gunFu().click();
        await pause();
        const confirm = document.querySelector('dialog:last-of-type');
        check(confirm.textContent.includes('10 / 19'), 'Gun Fu shows the wrong cost');
        await finishClose(confirm, confirm.querySelector('button.btn--primary'));
        check(raw().items.find(i => i.id === 'ammo5mmRounds')?.quantity === 9, 'Gun Fu did not cost 10 rounds');
    },
    async () => {
        const manual = item('weapon10mmPistol', { customName: 'Original', quantity: 2 });
        const hidden = item(manual.id, { grantedBy: 'inactiveFeat', customName: 'Hidden', mods: ['legendaryFreezing'] });
        const custom = { customName: 'Souvenir', quantity: 2, COST: 3, WEIGHT: 1, RARITY: 0, CATEGORY: 'misc', TYPE: 'other' };
        await reset({
            items: [manual, hidden], customItems: [custom],
            caps: 100, ncrDollars: 80, legionDenarius: 60, prewarMoney: 40,
        }, 'empty');
        const actions = itemManagement;
        const hiddenBefore = JSON.stringify(raw().items.find(i => i.grantedBy === 'inactiveFeat'));
        const manualUid = raw().items.find(i => i.customName === 'Original').uid;
        actions.addItem(item('ammo556mm', { quantity: 5 }), { caps: 10, ncrDollars: 4, legionDenarius: 3, prewarMoney: 2 });
        // Install a mod on one item of the stack, paying for it in the same update.
        context.updateCharacter(prev => ({
            ...setItemMods(prev, manualUid, ['legendaryFreezing'], 1),
            caps: prev.caps - 5, ncrDollars: prev.ncrDollars - 2,
        }));
        actions.removeItem(raw().items.find(i => i.id === 'ammo556mm'), 2, { caps: 4, legionDenarius: 1 });
        actions.updateItemCustomName(raw().customItems[0], 'Renamed souvenir');
        context.updateCharacter(prev => ({ caps: prev.caps - 3, prewarMoney: prev.prewarMoney - 1 }));
        await pause();
        const saved = raw();
        check(saved.caps === 86 && saved.ncrDollars === 74 && saved.legionDenarius === 58 && saved.prewarMoney === 37, 'Sequential edits overwrote currency changes');
        check(saved.items.find(i => i.id === 'ammo556mm')?.quantity === 3, 'An edit lost a purchase or sale');
        check(saved.items.find(i => i.customName === 'Original' && i.mods.length === 0)?.quantity === 1, 'Editing one item changed the original stack');
        check(saved.items.find(i => i.customName === 'Original' && !i.grantedBy && i.mods.includes('legendaryFreezing'))?.quantity === 1, 'Item edit was lost');
        check(saved.items.find(i => i.uid === manualUid)?.mods.length === 0, 'The remaining stack lost its uid');
        check(JSON.stringify(saved.items.find(i => i.grantedBy === 'inactiveFeat')) === hiddenBefore, 'Item edits changed hidden grants');
        check(saved.customItems.length === 1 && saved.customItems[0].customName === 'Renamed souvenir' && saved.customItems[0].quantity === 2, 'Custom item rename was lost or split the stack');
        // An item that is gone (merged or removed while a popup was open) is neither sold nor paid.
        check(actions.removeItem({ ...manual, uid: 'gone' }, 1, { caps: 50 }) === false, 'Removing a missing stack reported success');
        await pause();
        check(raw().caps === 86, 'Selling a missing stack credited caps');
    },
    async () => {
        const armor = item('armorCombatArm', { quantity: 2 });
        await reset({
            items: [
                armor,
                item('armorLeatherArm', { equipped: true, side: 'left' }),
                item('armorLeatherArm', { equipped: true, side: 'right' }),
                item('weaponPincerArm', { grantedBy: 'inactiveFeat' }),
            ],
        }, 'empty');
        inventoryActions.equipItem(context.character.items.find(i => i.id === armor.id));
        await pause();
        context.updateCharacter(prev => ({ items: [...prev.items, item('ammo556mm', { quantity: 3 })] }));
        await pause();
        const left = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === i18next.t('left'));
        check(left, 'Missing side selection');
        left.click();
        await pause();
        const saved = raw().items;
        check(saved.find(i => i.id === 'ammo556mm')?.quantity === 3, 'Side selection overwrote intervening inventory changes');
        check(saved.some(i => i.id === armor.id && i.equipped && i.side === 'left' && i.quantity === 1), 'Selected armor was not equipped on the chosen side');
        check(saved.some(i => i.id === armor.id && !i.equipped && i.quantity === 1), 'Equipping a stack lost the remaining item');
        check(saved.some(i => i.id === 'armorLeatherArm' && !i.equipped), 'Conflicting left armor remained equipped');
        check(saved.some(i => i.id === 'armorLeatherArm' && i.equipped && i.side === 'right'), 'Equipping left armor unequipped right armor');
        check(saved.some(i => i.grantedBy === 'inactiveFeat'), 'Equipping armor removed a hidden grant');
    },
    async () => {
        const body = item('robotPartBody', { equipped: true, mods: ['modRobotStandardPlating'] });
        await reset({ origin: 'mrHandy', items: [body], caps: 100 }, 'empty');
        // Items carry the uid of their saved stack: take the body from the derived inventory.
        mount('modify', { characterItem: context.character.items.find(i => i.id === body.id) });
        await pause();
        const plating = [...document.querySelectorAll('select')].find(s =>
            [...s.options].some(o => o.value === 'modRobotMisterGutsyPlating'));
        await select(plating, 'modRobotMisterGutsyPlating');
        const dialog = document.querySelector('dialog');
        dialog.querySelector('button.btn--primary').click();
        check(raw().items.some(i => i.id === 'robotPartThrusters'), 'Missing realistic robot thrusters fixture');
        context.updateCharacter(prev => ({
            items: [
                ...prev.items.map(i => i.id === 'robotPartThrusters'
                    ? { ...i, customName: 'Latest thrusters', mods: [...i.mods, 'modRobotFactoryArmorThrusters'] }
                    : i),
                item('ammo556mm', { quantity: 3 }),
            ],
            caps: 87,
        }));
        await pause();
        dialog.dispatchEvent(new Event('animationend', { bubbles: true }));
        await pause();
        const saved = raw();
        check(closed === 1, 'Mod confirmation did not finish');
        check(saved.caps === 87, 'Plating confirmation overwrote intervening currency changes');
        check(saved.items.find(i => i.id === 'ammo556mm')?.quantity === 3, 'Plating confirmation lost intervening inventory changes');
        const thrusters = saved.items.find(i => i.id === 'robotPartThrusters');
        check(thrusters?.customName === 'Latest thrusters' && thrusters.mods.includes('modRobotFactoryArmorThrusters'), 'Plating confirmation overwrote another part configuration');
        check(saved.items.filter(i => i.id.startsWith('robotPart')).every(i =>
            i.mods.includes('modRobotMisterGutsyPlating') && !i.mods.includes('modRobotStandardPlating')),
            'Plating was not replaced on all current robot parts');
    },
    async () => {
        await reset({
            origin: 'mrHandy',
            items: [item('robotPartBody', {
                mods: ['modRobotStandardPlating'],
                customName: 'Saved body',
            })],
            caps: 100,
        }, 'empty');
        check(raw().items.find(i => i.id === 'robotPartBody')?.equipped,
            'Loading did not normalize the saved intrinsic part');
        context.updateCharacter({ origin: 'survivor' });
        await pause();
        check(!context.character.items.some(i => i.id === 'robotPartBody'),
            'Changing origin did not hide the body');
        check(raw().items.find(i => i.id === 'robotPartBody')?.equipped,
            'Changing origin altered the hidden body equipped state');
        context.updateCharacter({ origin: 'mrHandy' });
        await pause();
        const body = context.character.items.find(i => i.id === 'robotPartBody');
        mount('apparel', { characterItem: body });
        await pause();
        const equip = document.querySelector('.item-card__action');
        check(equip?.disabled, 'Intrinsic body part can be manually unequipped');
        const before = JSON.stringify(raw().items);
        equip.click();
        inventoryActions.equipItem(body);
        await pause();
        check(JSON.stringify(raw().items) === before, 'Equip action changed the body');

        mount('modify', { characterItem: body });
        await pause();
        const module = [...document.querySelectorAll('select')].find(s =>
            [...s.options].some(o => o.value === 'modRobotLockpickModule'));
        await select(module, 'modRobotLockpickModule');
        context.updateCharacter(prev => ({
            items: [...prev.items, item('ammo556mm', { quantity: 3 })],
            caps: 87,
        }));
        await pause();
        const dialog = document.querySelector('dialog');
        await finishClose(dialog, dialog.querySelector('button.btn--primary'));
        let bodies = raw().items.filter(i => i.id === 'robotPartBody');
        check(bodies.length === 1 && bodies[0].quantity === 1,
            'Editing a module duplicated the body: ' + JSON.stringify(bodies));
        check(bodies[0].equipped && bodies[0].mods.includes('modRobotLockpickModule'),
            'Module edit did not preserve the intrinsic equipped state and selected module');
        check(raw().caps === 87 - mod.modRobotLockpickModule.COST,
            'Module edit did not deduct its cost from the latest caps: ' + raw().caps);
        check(raw().items.find(i => i.id === 'ammo556mm')?.quantity === 3,
            'Module edit changed ammo stacks: ' + JSON.stringify(
                raw().items.filter(i => i.id === 'ammo556mm')));

        itemManagement.updateItemCustomName(
            context.character.items.find(i => i.id === 'robotPartBody'), 'Renamed body');
        await pause();
        context.updateCharacter({ origin: 'survivor' });
        await pause();
        context.updateCharacter({ origin: 'mrHandy' });
        await pause();
        bodies = raw().items.filter(i => i.id === 'robotPartBody');
        check(bodies.length === 1 && bodies[0].quantity === 1,
            'Renaming or restoring the body duplicated it');
        check(bodies[0].customName === 'Renamed body' &&
            bodies[0].mods.includes('modRobotLockpickModule'),
            'Origin changes lost the saved name or module');
    },
    async () => {
        await reset({ perks: ['perkDogmeat'] }, 'companion');
        check(!raw().companions.dog, 'Fixture should start with an unsaved default companion');
        await addCompanionPerk('companionPerkASenseForDanger');
        check(raw().companions.dog?.perks.includes('companionPerkASenseForDanger'), 'First perk edit did not save the default companion');
        await changeInput(document.querySelector('input[type="text"]'), 'First saved dog');
        check(raw().companions.dog?.name === 'First saved dog', 'First name edit did not save the default companion');
        await changeInput(document.querySelector('input[type="number"]'), '2');
        const body = raw().companions.dog.special.body;
        const edit = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === i18next.t('editStats'));
        check(edit, 'Missing companion edit button');
        edit.click();
        await pause();
        document.querySelector('#c-special .special').click(); // selects BODY for the stepper bar
        await pause();
        const plus = document.querySelectorAll('.stat-edit-bar .stepper button')[1];
        plus.click();
        plus.click();
        await pause();
        check(raw().companions.dog.special.body === body + 2, 'Consecutive SPECIAL changes reused a rendered snapshot');
        check(raw().companions.dog.special.mind === 4, 'Companion edit lost the default MIND');
        check(raw().companions.dog.name === 'First saved dog' && raw().companions.dog.currentHp === 2, 'SPECIAL editing overwrote companion name or HP');
        check(raw().companions.dog.perks.includes('companionPerkASenseForDanger'), 'Companion edits overwrote saved perks');
    },
    async () => {
        const ids = ['perkMysteriousStranger', 'traitMotherWasteland', 'traitRiteOfPassage'];
        await reset({
            origin: 'tribal', perks: [ids[0]], traits: ids.slice(1),
        }, 'feats');
        for (const id of ids) {
            const name = [...document.querySelectorAll('.trait-perk-item__name-label')]
                .find(n => n.textContent.trim() === i18next.t(id));
            check(name && !name.classList.contains('trait-perk-item__name-label--disabled'), 'Manual feat is still marked unimplemented: ' + id);
        }
        check(document.querySelectorAll('.perk-action-button').length === 3, 'Expected exactly the three owned manual actions');
        context.updateCharacter({ origin: 'survivor', special: { luck: 6 } });
        await pause();
        check(document.querySelectorAll('.perk-action-button').length === 0, 'Invalidated feats kept manual actions');
        for (const view of ['perk-selection', 'trait-selection']) {
            await reset({ origin: 'tribal' }, view);
            for (const id of view === 'perk-selection' ? ids.slice(0, 1) : ids.slice(1)) {
                const name = [...document.querySelectorAll('.feat-picker__name')]
                    .find(n => n.textContent.trim() === i18next.t(id));
                check(name && name.style.textDecoration !== 'line-through', 'Selector marks manual feat unimplemented: ' + id);
            }
        }
    },
    async () => {
        await reset({ origin: 'tribal', traits: ['traitMotherWasteland'], currentLuck: 5 }, 'feats');
        let dialog = await activateFeat('traitMotherWasteland');
        check(raw().currentLuck === 5, 'Opening Mother Wasteland spent luck');
        await finishClose(dialog);
        check(raw().currentLuck === 5, 'Cancelling Mother Wasteland spent luck');
        dialog = await activateFeat('traitMotherWasteland');
        context.updateCharacter({ currentLuck: 4 });
        await pause();
        const confirm = dialog.querySelector('button.btn--primary');
        confirm.click();
        confirm.click();
        context.updateCharacter({ currentLuck: 3, caps: 87 });
        await pause();
        dialog.dispatchEvent(new Event('animationend', { bubbles: true }));
        await pause();
        check(raw().currentLuck === 2, 'Confirmation did not deduct exactly once from the latest luck');
        check(raw().caps === 87, 'Manual action overwrote an intervening character update');
    },
    async () => {
        await reset({ origin: 'tribal', traits: ['traitMotherWasteland'], currentLuck: 0 }, 'feats');
        const dialog = await activateFeat('traitMotherWasteland');
        check(dialog.textContent.includes(i18next.t('notEnoughLuckAlert')), 'Zero luck did not show the resource alert');
        check(!dialog.querySelector('button.btn--primary') && raw().currentLuck === 0, 'Zero luck still opened a payable confirmation');
    },
    async () => {
        for (const random of [0.4, 0.6]) {
            await reset({ origin: 'tribal', traits: ['traitRiteOfPassage'], currentLuck: 0 }, 'feats');
            Math.random = () => random;
            let dialog = await activateFeat('traitRiteOfPassage');
            check(dialog.querySelectorAll('.d6-dice').length === 1, 'Rite of Passage must roll exactly one combat die');
            dialog.querySelector('button.btn--primary').click();
            await pause();
            check(dialog.querySelector('.d6-face-effect'), 'Expected a combat die effect');
            check(raw().currentLuck === 0, 'Luck was refunded before confirming the result');
            context.updateCharacter({ currentLuck: 5, special: { luck: 6 } });
            await pause();
            await finishClose(dialog, dialog.querySelector('button.btn--primary'));
            check(context.character.maxLuck === 6 && raw().currentLuck === 6, 'Refund did not use latest luck and maximum');
            dialog = await activateFeat('traitRiteOfPassage');
            dialog.querySelector('button.btn--primary').click();
            await pause();
            context.updateCharacter({ special: { luck: 4 } });
            await pause();
            await finishClose(dialog, dialog.querySelector('button.btn--primary'));
            check(raw().currentLuck === 4, 'Rite of Passage exceeded the newly reduced maximum');
        }
    },
    async () => {
        const fixture = { origin: 'tribal', traits: ['traitRiteOfPassage'], currentLuck: 2 };
        let dialog;
        for (const random of [0, 0.2, 0.7, 0.99]) {
            await reset(fixture, 'feats');
            dialog = await activateFeat('traitRiteOfPassage');
            Math.random = () => random;
            dialog.querySelector('button.btn--primary').click();
            await pause();
            check(!dialog.querySelector('.d6-face-effect'), 'Expected a non-effect combat die');
            await finishClose(dialog, dialog.querySelector('button.btn--primary'));
            check(raw().currentLuck === 2, 'A non-effect die refunded luck');
        }
        for (const rolled of [false, true]) {
            await reset(fixture, 'feats');
            dialog = await activateFeat('traitRiteOfPassage');
            if (rolled) {
                dialog.querySelector('button.btn--primary').click();
                await pause();
            }
            await finishClose(dialog);
            check(raw().currentLuck === 2, 'Cancelling the combat die refunded luck');
        }
    },
    async () => {
        await reset({ perks: ['perkMysteriousStranger'], currentLuck: 8 }, 'feats');
        let dialog = await activateFeat('summonStranger');
        check(raw().currentLuck === 8, 'Summoning charged luck before the first roll');
        check(dialog.querySelectorAll('.d20-dice').length === 3, 'Stranger must use three d20s');
        check(dialog.textContent.includes('Target: 16') && dialog.textContent.includes('Critical \u2264 6'), 'Stranger did not use AGI 10 and tagged Small Guns 6');
        check(dialog.querySelector('select').disabled && dialog.querySelector('select').value === 'agility', 'Stranger SPECIAL selection changed');
        await finishClose(dialog);
        check(raw().currentLuck === 8, 'Cancelling the stranger roll spent luck');
        dialog = await activateFeat('summonStranger');
        const roll = dialog.querySelector('button.btn--primary');
        roll.click();
        roll.click();
        await pause();
        check(raw().currentLuck === 7, 'Stranger first roll must cost exactly one luck');
        check([...dialog.querySelectorAll('.d20-dice')].every(d => d.textContent === '9'), 'Stranger did not roll all three dice');
        check(![...dialog.querySelectorAll('button')].some(b => b.textContent.trim() === i18next.t('roll')), 'Stranger allowed another skill roll');
        dialog.querySelector('button.btn--primary').click();
        await pause();
        const damage = document.querySelector('dialog:last-of-type');
        check(damage !== dialog && damage.querySelector('.d6-dice'), 'Stranger did not continue to its damage popup');
        check(raw().currentLuck === 7, 'Opening stranger damage charged luck again');
        await finishClose(damage);
        await finishClose(dialog);
        check(raw().currentLuck === 7, 'Closing after the stranger roll charged again');
        check(!raw().items.some(i => i.id === 'weapon44Pistol'), 'Stranger weapon leaked into the player inventory');
    },
    async () => {
        UISettingsManager.setRegion('mojave');
        UISettingsManager.setTheme('theme-fallout-3');
        UISettingsManager.setDisplayEffects({ scanLines: 'off', flicker: 'off' });
        await reset({ mapCodes: ['g00d', commonwealthMarkers[0].code] }, 'map-settings');
        const surface = () => document.querySelector('.map-surface');
        document.querySelectorAll('.sub-tabs .sub-tab')[1]?.click(); // System sub-tab holds the region selector
        await pause();
        const selector = document.querySelector('#region-select');
        check(surface().style.backgroundImage.includes('/img/png/map.png'),
            'Initial region did not load from persisted settings');
        const initialCodes = JSON.stringify(raw().mapCodes);
        const initialSettings = JSON.parse(localStorage.getItem('PB3K_settings'));
        const oldSurface = surface();
        await select(selector, 'commonwealth');
        check(surface().style.backgroundImage.includes('Commonwealth.webp') && !oldSurface.isConnected,
            'Changing region did not replace the mounted map view');
        check(document.getElementById(commonwealthMarkers[0].code) && !document.getElementById('g00d'),
            'Region markers did not update with the image');
        const persisted = JSON.parse(localStorage.getItem('PB3K_settings'));
        check(persisted.REGION === 'commonwealth' &&
            persisted.THEME === initialSettings.THEME &&
            persisted.SCAN_LINES === initialSettings.SCAN_LINES &&
            persisted.GLOW === initialSettings.GLOW,
            'Region change did not persist or overwrote other settings');

        UISettingsManager.setRegion('capitalWasteland');
        await pause();
        check(selector.value === 'capitalWasteland' &&
            surface().style.backgroundImage.includes('CapitalWasteland.webp'),
            'External region changes did not update both subscribers');
        await changeInput(document.querySelector('.map-unlock-form input'), 'abcd');
        const stored = JSON.stringify({ ...persisted, REGION: 'mojave' });
        localStorage.setItem('PB3K_settings', stored);
        window.dispatchEvent(new StorageEvent('storage', {
            key: 'PB3K_settings', storageArea: localStorage, newValue: stored,
        }));
        await pause();
        check(selector.value === 'mojave' && surface().style.backgroundImage.includes('/img/png/map.png'),
            'Cross-window storage notifications did not update the mounted map');
        check(document.querySelector('.map-unlock-form input').value === '',
            'Changing region retained an unfinished unlock code');
        check(JSON.stringify(raw().mapCodes) === initialCodes, 'Changing region altered saved locations');

        UISettingsManager.setRegion('commonwealth');
        await pause();
        localStorage.removeItem('PB3K_settings');
        window.dispatchEvent(new StorageEvent('storage', {
            key: 'PB3K_settings', storageArea: localStorage,
        }));
        await pause();
        check(selector.value === 'mojave' && surface().style.backgroundImage.includes('/img/png/map.png'),
            'Removing settings did not restore the default region');
        UISettingsManager.setRegion('commonwealth');
        await reset({}, 'map-settings');
        check(surface().style.backgroundImage.includes('Commonwealth.webp'),
            'Remounting the map did not use the persisted region');
    },
    async () => {
        UISettingsManager.setRegion('mojave');
        await reset({ mapCodes: ['g00d'] }, 'map-settings');
        const form = document.querySelector('.map-unlock-form');
        const input = form.querySelector('input');
        await changeInput(input, 'PR1M');
        form.requestSubmit();
        await pause();
        check(raw().mapCodes.includes('pr1m') && input.value === '',
            'Submitting the unlock form did not normalize and save the code');
        await changeInput(input, 'pr1m');
        form.requestSubmit();
        await pause();
        check(raw().mapCodes.filter(code => code === 'pr1m').length === 1,
            'Repeated unlocking duplicated a saved location');
        await changeInput(input, 'zzzz');
        form.requestSubmit();
        await pause();
        check(!raw().mapCodes.includes('zzzz'), 'Invalid code unlocked a location');

        const marker = document.getElementById('g00d').closest('.map-marker');
        marker.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, button: 0, pointerType: 'touch',
        }));
        await waitFor(() => document.querySelector('dialog'), 'Marker long press did not open confirmation');
        marker.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        context.updateCharacter(prev => ({ mapCodes: [...prev.mapCodes, 'nv4c'] }));
        await pause();
        const dialog = document.querySelector('dialog');
        await finishClose(dialog, dialog.querySelector('button.btn--danger'));
        check(!raw().mapCodes.includes('g00d') &&
            raw().mapCodes.includes('pr1m') && raw().mapCodes.includes('nv4c'),
            'Deferred deletion overwrote intervening location changes');

        UISettingsManager.setRegion('commonwealth');
        await pause();
        const unchanged = JSON.stringify(raw().mapCodes);
        await changeInput(document.querySelector('.map-unlock-form input'), 'g00d');
        document.querySelector('.map-unlock-form').requestSubmit();
        await pause();
        check(JSON.stringify(raw().mapCodes) === unchanged, 'Non-Mojave unlocking changed unexpectedly');
    },
    async () => {
        await reset({}, 'empty');
        const frame = document.createElement('iframe');
        frame.style.cssText = 'position:fixed;left:0;top:0;width:390px;height:844px;border:0';
        frame.src = '/__ui_regressions__/map-layout';
        document.body.append(frame);
        try {
            await waitFor(() => frame.contentDocument?.querySelector('.tab-button'),
                'Map layout app did not mount');
            const doc = frame.contentDocument;
            const win = frame.contentWindow;
            const tab = label => [...doc.querySelectorAll('nav .tab-button')]
                .find(button => button.textContent.trim() === label);
            tab('MAP').click();
            await waitFor(() => doc.querySelector('.map-surface'), 'Map tab did not open');
            const settle = () => new Promise(resolve =>
                win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
            const assertFits = label => {
                const panel = doc.querySelector('main.map-panel');
                const viewport = doc.querySelector('.map-viewport');
                const form = doc.querySelector('.map-unlock-form');
                const surface = doc.querySelector('.map-surface');
                const bounds = viewport.getBoundingClientRect();
                const formBounds = form.getBoundingClientRect();
                const panelBounds = panel.getBoundingClientRect();
                const mapBounds = surface.getBoundingClientRect();
                const style = win.getComputedStyle(panel);
                check(bounds.height > 0 && bounds.width > 0, label + ': map has no available space');
                check(panel.scrollHeight <= panel.clientHeight + 1 &&
                    panel.scrollWidth <= panel.clientWidth + 1 && panel.scrollTop === 0,
                    label + ': map panel has scrollable overflow');
                check(doc.scrollingElement.scrollHeight <= win.innerHeight + 1 &&
                    doc.scrollingElement.scrollWidth <= win.innerWidth + 1,
                    label + ': page has scrollable overflow');
                check(formBounds.bottom <= win.innerHeight &&
                    formBounds.right <= win.innerWidth && formBounds.left >= 0 &&
                    bounds.bottom <= formBounds.top,
                    label + ': unlock controls are clipped or overlap the map');
                check(Math.abs(formBounds.bottom - (panelBounds.bottom -
                    parseFloat(style.borderBottomWidth) - parseFloat(style.paddingBottom))) <= 1,
                    label + ': map and controls do not fill the panel');
                check(mapBounds.left <= bounds.left + 1 && mapBounds.right >= bounds.right - 1 &&
                    mapBounds.top <= bounds.top + 1 && mapBounds.bottom >= bounds.bottom - 1,
                    label + ': map does not cover its viewport');
                check(Math.abs(surface.offsetWidth - surface.offsetHeight) <= 1,
                    label + ': map aspect ratio was distorted');
            };

            for (const [width, height] of [[390, 844], [360, 640], [844, 390], [1280, 900], [1280, 480]]) {
                frame.style.width = width + 'px';
                frame.style.height = height + 'px';
                await waitFor(() => doc.querySelectorAll('main').length === (width >= 900 ? 2 : 1),
                    'Responsive layout did not switch at ' + width);
                await settle();
                const label = width + 'x' + height;
                assertFits(label);
                const viewport = doc.querySelector('.map-viewport');
                const surface = doc.querySelector('.map-surface');
                const rect = viewport.getBoundingClientRect();
                const clientX = rect.left + rect.width / 2;
                const clientY = rect.top + rect.height / 2;
                const beforeScale = new win.DOMMatrix(surface.style.transform).a;
                const wheel = new win.WheelEvent('wheel', {
                    deltaY: -120, clientX, clientY, bubbles: true, cancelable: true,
                });
                viewport.dispatchEvent(wheel);
                await settle();
                check(wheel.defaultPrevented && Math.abs(
                    new win.DOMMatrix(surface.style.transform).a - beforeScale * Math.exp(0.6 / 3)
                ) < 0.001, label + ': wheel zoom did not run exactly once');
                const beforePan = surface.style.transform;
                surface.dispatchEvent(new win.PointerEvent('pointerdown', {
                    pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1,
                    clientX, clientY, bubbles: true,
                }));
                doc.dispatchEvent(new win.PointerEvent('pointermove', {
                    pointerId: 1, pointerType: 'mouse', buttons: 1,
                    clientX: clientX - 30, clientY: clientY - 20, bubbles: true,
                }));
                doc.dispatchEvent(new win.PointerEvent('pointerup', {
                    pointerId: 1, pointerType: 'mouse', bubbles: true,
                }));
                await settle();
                check(surface.style.transform !== beforePan, label + ': dragging did not pan the map');
                assertFits(label + ' after interaction');
            }
            UISettingsManager.setRegion('commonwealth');
            await waitFor(() => doc.querySelector('.map-surface')?.style.backgroundImage.includes('Commonwealth.webp'),
                'Actual cross-window storage changes did not update the mounted map');
            await settle();
            assertFits('Region changed from another window');
            const settings = doc.querySelector('nav .tab-button.mini');
            settings.click();
            await waitFor(() => doc.querySelector('.sub-tabs .sub-tab'), 'Settings tab did not open');
            doc.querySelectorAll('.sub-tabs .sub-tab')[1].click(); // System sub-tab holds the region selector
            await waitFor(() => doc.querySelector('#region-select'), 'Settings system sub-tab did not open');
            const panel = doc.querySelector('.l-desktop-right-panel main');
            check(!panel.classList.contains('map-panel') &&
                win.getComputedStyle(panel).overflowY === 'auto' &&
                panel.scrollHeight > panel.clientHeight,
                'Non-map tabs lost normal panel scrolling');
            panel.scrollTop = 50;
            check(panel.scrollTop > 0, 'Settings content is no longer scrollable');
            for (const [width, height] of [[320, 640], [360, 640], [390, 844], [844, 390], [900, 600], [1280, 900]]) {
                frame.style.width = width + 'px';
                frame.style.height = height + 'px';
                await waitFor(() => doc.querySelectorAll('main').length === (width >= 900 ? 2 : 1),
                    'Settings layout did not switch at ' + width);
                await settle();
                for (const language of ['en', 'it']) {
                    // Crossing the layout breakpoint remounts the tab, which resets it to the Characters sub-tab.
                    if (!doc.querySelector('#language-select')) {
                        doc.querySelectorAll('.sub-tabs .sub-tab')[1]?.click();
                        await pause();
                    }
                    const languageSelect = doc.querySelector('#language-select');
                    languageSelect.value = language;
                    languageSelect.dispatchEvent(new win.Event('change', { bubbles: true }));
                    await pause();
                    await settle();
                    const regionSelect = doc.querySelector('#region-select');
                    regionSelect.value = 'capitalWasteland';
                    regionSelect.dispatchEvent(new win.Event('change', { bubbles: true }));
                    await pause();
                    const preferences = regionSelect.parentElement.parentElement;
                    const bounds = preferences.getBoundingClientRect();
                    for (const selector of preferences.querySelectorAll('select')) {
                        const field = selector.getBoundingClientRect();
                        check(field.left >= bounds.left - 1 && field.right <= bounds.right + 1,
                            width + ' ' + language + ': preference selector overflows its row');
                    }
                    if (width <= 390) {
                        check(regionSelect.getBoundingClientRect().top >
                            doc.querySelector('#language-select').getBoundingClientRect().top,
                            width + ' ' + language + ': region selector did not wrap');
                    }
                }
            }
            tab('MAP').click();
            await waitFor(() => doc.querySelector('.map-surface'), 'Map did not reopen');
            await settle();
            assertFits('Map reopened after a scrolling tab');
            check(win.mapLayoutErrors.length === 0, 'Map layout runtime errors: ' + JSON.stringify(win.mapLayoutErrors));
        } finally {
            frame.remove();
        }
    },
    async () => {
        await reset({}, 'empty');
        const meta = document.querySelector('meta[name="theme-color"]');
        check(meta, 'Missing theme-color metadata');
        const originalTheme = UISettingsManager.getCurrentTheme();
        document.body.classList.add('theme-regression-sentinel');
        try {
            for (const theme of Object.keys(THEMES)) {
                UISettingsManager.setTheme(theme);
                const style = getComputedStyle(document.body);
                const primaryColor = style.getPropertyValue('--primary-color');
                check(primaryColor.trim().length > 0 && meta.content === primaryColor,
                    theme + ': theme metadata does not match the primary color: ' + meta.content);
                check(document.body.classList.contains('theme-regression-sentinel'),
                    'Changing theme removed unrelated body classes');
                check(UISettingsManager.getCurrentTheme() === theme, 'Theme was not persisted');
            }
            UISettingsManager.setTheme('theme-fallout-new-vegas');
            Object.keys(THEMES).forEach(theme => document.body.classList.remove(theme));
            meta.content = '#afff03';
            UISettingsManager.applyAll();
            check(document.body.classList.contains('theme-fallout-new-vegas') &&
                meta.content === getComputedStyle(document.body).getPropertyValue('--primary-color'),
                'Startup did not restore the saved theme and matching primary color');
        } finally {
            UISettingsManager.setTheme(originalTheme);
            document.body.classList.remove('theme-regression-sentinel');
        }
    },
    async () => {
        // The retired single display setting (CRT_effect) becomes scan lines + flicker, once
        const original = localStorage.getItem('PB3K_settings');
        try {
            const cases = [
                ['on', { scanLines: 'medium', flicker: 'medium', glow: 'medium' }],
                ['noFlicker', { scanLines: 'medium', flicker: 'off', glow: 'medium' }],
                ['off', { scanLines: 'off', flicker: 'off', glow: 'medium' }],
            ];
            for (const [legacy, expected] of cases) {
                localStorage.setItem('PB3K_settings', JSON.stringify({ CRT_effect: legacy, THEME: 'theme-dead-money' }));
                const effects = UISettingsManager.getDisplayEffects();
                check(JSON.stringify(effects) === JSON.stringify(expected),
                    'CRT_effect ' + legacy + ' migrated to ' + JSON.stringify(effects));
                const stored = JSON.parse(localStorage.getItem('PB3K_settings'));
                check(!('CRT_effect' in stored) && stored.THEME === 'theme-dead-money',
                    'CRT_effect migration kept the old key or lost other settings');
            }
            UISettingsManager.setDisplayEffects({ glow: 'off', flicker: 'off' });
            check(document.body.dataset.glow === 'off' && document.body.dataset.flicker === 'off' &&
                document.body.dataset.scanLines === 'off', 'Display effects were not applied to the body');
            check(getComputedStyle(document.body).textShadow === 'none', 'Glow off left the text glow');
        } finally {
            if (original === null) localStorage.removeItem('PB3K_settings');
            else localStorage.setItem('PB3K_settings', original);
            UISettingsManager.applyAll();
        }
    },
    async () => {
        const extraDice = () => document.querySelectorAll('.dice-popup__dice-grid--priced .d6-popup__die').length;
        const quickHands = async (id, ammo) => {
            await reset({ perks: ['perkQuickHands'], items: [item(id), item(ammo, { quantity: 90 })] },
                'd6', { usingItem: item(id) });
            const before = extraDice();
            [...document.querySelectorAll('dialog button')]
                .find(b => b.textContent.trim() === i18next.t('perkQuickHands')).click();
            await pause();
            await finishClose([...document.querySelectorAll('dialog')].at(-1),
                [...document.querySelectorAll('dialog')].at(-1).querySelector('button.btn--primary, button.btn--confirm'));
            return [before, extraDice()].join();
        };
        const pistol = await quickHands('weapon10mmPistol', 'ammo10mm');
        check(pistol === '2,4', 'Fire Rate 2 became ' + pistol);
        const shotgun = await quickHands('weaponDoubleBarrelShotgun', 'ammoShotgunShell');
        check(shotgun === '0,2', 'Fire Rate 0 became ' + shotgun);
    },
    async () => {
        const dice = async (id, hasSneakAttack) => {
            await reset({ items: [item(id), item('ammoShotgunShell', { quantity: 9 })] },
                'd6', { usingItem: item(id), hasSneakAttack });
            return document.querySelectorAll('.d6-popup__die').length;
        };
        const vicious = 'weaponDoubleBarrelShotgun';
        check(await dice(vicious, true) - await dice(vicious, false) === 2, 'Vicious sneak attack is not +2 dice');
        const plain = 'weaponCombatShotgun';
        check(await dice(plain, true) === await dice(plain, false), 'Gaining Vicious also added dice');
        // Every die shows an Effect: 2 damage each with Vicious, nothing flat on top
        await dice(vicious, true);
        const count = document.querySelectorAll('.d6-popup__die').length;
        document.querySelector('dialog button.btn--primary').click();
        await pause();
        const total = document.querySelector('.d6-popup__result-value').textContent.trim();
        check(Number(total) === count * 2, 'Sneak attack damage was ' + total + ' on ' + count + ' dice');
    },
    async () => {
        const extra = async id => {
            const stack = item(id);
            await reset({ items: [stack] }, 'd6', { usingItem: stack });
            return [...document.querySelectorAll('.dice-popup__dice-grid--priced .d6-popup__die')];
        };
        for (const id of ['weaponJavelin', 'weaponFragGrenade']) {
            const dice = await extra(id);
            check(dice.length === 3, id + ' offers ' + dice.length + ' AP dice');
            check(dice[0].textContent.includes('1 ' + i18next.t('ap')), id + ' dice are not priced in AP');
        }
        check((await extra('weaponFragMine')).length === 0, 'A mine offers AP dice');
    },
    async () => {
        const rifle = item('weaponAssaultRifle');
        const ammo = () => raw().items.find(i => i.id === 'ammo556mm')?.quantity ?? 0;
        const button = label => [...document.querySelector('dialog:last-of-type').querySelectorAll('button')]
            .find(b => b.textContent.trim() === i18next.t(label));
        await reset({ items: [rifle] }, 'd20', { skillId: 'smallGuns', usingItem: rifle });
        button('roll').click();
        await pause();
        check((await takeAlerts()) === 1 && button('damage').disabled, 'An attack without ammo was rolled');

        await reset({ items: [rifle, item('ammo556mm', { quantity: 5 })] }, 'd20', { skillId: 'smallGuns', usingItem: rifle });
        check(document.querySelector('[data-cost="ammo"]').textContent.includes('5 → 4'), 'The d20 popup does not show the ammo cost');
        button('roll').click();
        await pause();
        check(ammo() === 4, 'The attack spent ' + (5 - ammo()) + ' ammo');
        // A Luck reroll is the same shot
        document.querySelector('.d20-dice').click();
        await pause();
        button('reroll').click();
        await pause();
        check(ammo() === 4, 'A reroll spent ammo');
        button('damage').click();
        await pause();
        check(document.querySelector('dialog:last-of-type [data-cost="ammo"]').textContent.endsWith('4'), 'The damage popup charges the shot again');
        document.querySelector('.dice-popup__dice-grid--priced .d6-dice').click();
        await pause();
        button('roll').click();
        await pause();
        check(ammo() === 3, 'One extra shot left ' + ammo() + ' ammo');
    },
    // d20 popup: options of every attack first, those from perks in their own group
    async () => {
        const rifle = item('weaponHuntingRifle');
        await reset({
            perks: ['perkEntomologist', 'perkAwareness'],
            skills: { smallGuns: 4 },
            items: [rifle, item('ammo308Rounds', { quantity: 5 })],
        }, 'd20', { skillId: 'smallGuns', usingItem: rifle });
        const top = () => document.querySelector('dialog:last-of-type');
        const button = label => [...top().querySelectorAll('button')]
            .find(b => b.textContent.trim() === i18next.t(label));
        const labels = group => [...(group?.querySelectorAll('.roll-option__main') ?? [])]
            .map(l => l.textContent);
        const tick = async label => {
            const row = [...document.querySelectorAll('.roll-option__main')]
                .find(l => l.textContent === i18next.t(label));
            check(row, 'Missing option: ' + label);
            row.click();
            await pause();
        };
        const groups = () => document.querySelectorAll('.roll-options');
        check(labels(groups()[0]).join() === ['actionAim', 'sneakAttack', 'hitLocation'].map(k => i18next.t(k)).join(),
            'Options of every attack: ' + labels(groups()[0]));
        check(labels(groups()[1]).join() === i18next.t('rollConditionTargetInsect'),
            'Options from perks: ' + labels(groups()[1]));
        await tick('actionAim');
        check(labels(groups()[1]).length === 2, 'The Aim did not bring its condition');
        await tick('rollConditionTargetInsect');
        await tick('hitLocation');
        const part = name => document.querySelector('.option-strip [aria-label="' + i18next.t(name) + '"]');
        check(part('torso').getAttribute('aria-pressed') === 'true', 'The first hit location is not the torso');
        part('leftArm').click();
        await pause();
        const stepper = document.querySelector('.roll-difficulty .stepper');
        stepper.querySelectorAll('button')[1].click();
        await pause();
        stepper.querySelectorAll('button')[1].click();
        await pause();
        const shown = () => stepper.querySelector('.stepper__value').textContent;
        check(shown() === '2', 'GM difficulty 1 at a chosen location shows ' + shown());
        check(!document.querySelector('.roll-result'), 'A result shows before the roll');
        button('roll').click();
        await pause();
        // Both dice are 9 against 14: 2 successes, exactly the difficulty with the location
        const result = document.querySelector('.roll-result');
        check(result?.classList.contains('roll-result--success') && !result.textContent.includes('+'),
            'Result after the roll: ' + result?.textContent);
        // Without a difficulty the same box shows the count
        const setDifficulty = async (index, times) => {
            for (let i = 0; i < times; i++) {
                document.querySelector('.roll-difficulty .stepper').querySelectorAll('button')[index].click();
                await pause();
            }
        };
        await setDifficulty(0, 2);
        const plain = document.querySelector('.roll-result');
        check(plain?.classList.contains('roll-result--neutral') &&
            plain.textContent.includes(i18next.t('successes') + ': 2') &&
            plain.textContent.includes(i18next.t('rollNoDifficulty')),
            'Result without a difficulty: ' + plain?.textContent);
        // Difficulty 0 plus the location: one success too many is 1 AP, shown in the costs too
        await setDifficulty(1, 1);
        check(document.querySelector('[data-cost="ap"]').textContent.endsWith('+1'),
            'AP gained in the costs: ' + document.querySelector('[data-cost="ap"]').textContent);
        await setDifficulty(1, 1);
        check(labels(document).join() === ['actionAim', 'hitLocation', 'rollConditionTargetInsect'].map(k => i18next.t(k)).join(),
            'Options left after the roll: ' + labels(document));
        check([...document.querySelectorAll('.roll-option input, .option-strip button')].every(i => i.disabled),
            'An option can change after the roll');
        button('damage').click();
        await pause();
        check(top().querySelector('.hit-location__name').textContent === i18next.t('leftArm'),
            'The damage popup ignores the chosen hit location');
        check(top().textContent.includes(i18next.t('effectPiercing')), 'The Insect condition gives no Piercing');

        // Inaccurate: the Aim cannot be ticked and the row says why
        const gun = item('weaponMinigun');
        await reset({ items: [gun] }, 'd20', { skillId: 'bigGuns', usingItem: gun });
        const aim = document.querySelector('.roll-option');
        check(aim.querySelector('input').disabled, 'An Inaccurate weapon can aim');
        check(aim.textContent.includes(i18next.t('rollOptionBlocked', { reason: i18next.t('qualityInaccurate') })),
            'The Aim row does not say what blocks it: ' + aim.textContent);
    },
    async () => {
        await reset({ perks: ['perkSmoothTalker'] }, 'd20', { skillId: 'speech' });
        check(document.querySelectorAll('.roll-option').length === 1, 'A Speech test shows attack options');
        document.querySelector('.roll-option__main').click();
        await pause();
        document.querySelector('dialog button.btn--primary').click();
        await pause();
        check(document.querySelector('.d20-popup__free-rerolls'), 'Opposed test gave no free re-roll');
    },
    // A row that needs one SPECIAL goes away with it, and an old tick gives nothing
    async () => {
        await reset({
            perks: ['perkClassFreak', 'perkDogmeat'],
            companions: { dog: { ...createDefaultCompanion('dog'), perks: ['companionPerkSoulfulEyes'] } },
            activeCompanionId: 'dog',
        }, 'd20', { skillId: 'speech' });
        const rows = () => [...document.querySelectorAll('.roll-option__main')].map(l => l.textContent);
        const both = ['rollConditionTargetMutatedHuman', 'rollConditionCompanionAssists'].map(k => i18next.t(k));
        check(rows().join() === both.join(), 'Rows of a CHA + Speech test: ' + rows());
        document.querySelector('.roll-option__main').click();
        await pause();
        await select(document.querySelector('dialog select'), 'intelligence');
        check(rows().length === 0, 'Rows left on an INT test: ' + rows());
        document.querySelector('dialog button.btn--primary').click();
        await pause();
        check(!document.querySelector('.d20-popup__free-rerolls'), 'An INT test kept the CHA re-roll');
    },
    async () => {
        const price = () => Number(document.querySelector('#trade-price').value);
        const pistol = item('weapon10mmPistol'); // 50 caps
        await reset({ items: [pistol] }, 'trade', { characterItem: pistol, tradeMode: 'sell' });
        check(price() === 12.5, 'Selling starts at ' + price());
        await reset({ items: [pistol] }, 'trade', { characterItem: pistol, tradeMode: 'buy' });
        check(price() === 50, 'Buying starts at ' + price());
    },
];
const results = [];
for (const run of cases) {
    try {
        await run();
        results.push(null);
    } catch (error) {
        results.push(error.stack ?? String(error));
    }
}
await fetch('/__ui_regressions__/results', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ results, runtimeErrors }),
});
`;

test(
    'Browser interaction regressions',
    { skip: !chrome && 'Chrome/Chromium not found; set CHROME_PATH' },
    async t => {
        const profile = await mkdtemp(join(tmpdir(), 'pb3k-ui-test-'));
        let vite, browser, timer;
        const requests = [];
        try {
            let resolveResult, rejectResult;
            const completed = new Promise((resolve, reject) => {
                resolveResult = resolve;
                rejectResult = reject;
            });
            const handleFixtureRequest = (req, res, next) => {
                requests.push(req.url);
                if (req.url === '/__ui_regressions__/results' && req.method === 'POST') {
                    let body = '';
                    req.on('data', chunk => {
                        body += chunk;
                    });
                    req.on('end', () => {
                        try {
                            const result = JSON.parse(body);
                            res.end('ok');
                            resolveResult(result);
                        } catch (error) {
                            res.writeHead(400).end();
                            rejectResult(error);
                        }
                    });
                } else if (req.url === '/' || req.url === '/__ui_regressions__/map-layout') {
                    res.setHeader('Content-Type', 'text/html');
                    res.end(`<!doctype html><html><head><meta name="theme-color" content="#afff03"></head><body><div id="root"></div>
                    <script>
                        const report = message => fetch('/__ui_regressions__/results', {
                            method: 'POST', body: JSON.stringify({results: [], runtimeErrors: [message]}),
                        });
                        window.addEventListener('error', event => report(
                            event.error?.stack ?? event.message ?? ('Module load failed: ' + event.target?.src)
                        ), {once: true, capture: true});
                        window.addEventListener('unhandledrejection', event => report(String(event.reason)), {once: true});
                    </script>
                    <script type="module" src="${req.url === '/' ? entryPath : mapLayoutPath}"></script></body></html>`);
                } else {
                    next();
                }
            };
            vite = await createServer({
                root,
                configFile: false,
                cacheDir: join(profile, 'vite-cache'),
                logLevel: 'warn',
                resolve: { alias: { '@': join(root, 'src') } },
                server: { host: '127.0.0.1', watch: null },
                optimizeDeps: {
                    entries: [],
                    noDiscovery: true,
                    include: [
                        'react',
                        'react/jsx-dev-runtime',
                        'react-dom',
                        'react-dom/client',
                        'i18next',
                        'react-i18next',
                        'zustand',
                        'zustand/middleware',
                        'fitty',
                        'zod',
                        '@iconify/react/offline',
                    ],
                },
                esbuild: { jsx: 'automatic' },
                define: { __APP_VERSION__: JSON.stringify('ui-test') },
                plugins: [
                    {
                        name: 'ui-regression-fixture',
                        configureServer(server) {
                            server.middlewares.use(handleFixtureRequest);
                        },
                        resolveId(id) {
                            if (id === entryPath) {
                                return entryId;
                            }
                            if (id === mapLayoutPath) {
                                return mapLayoutId;
                            }
                        },
                        load(id) {
                            if (id === entryId) {
                                return fixture;
                            }
                            if (id === mapLayoutId) {
                                return mapLayoutFixture;
                            }
                        },
                    },
                ],
            });
            await vite.listen();
            const url = `http://127.0.0.1:${vite.httpServer.address().port}/`;
            assert.equal((await fetch(url)).status, 200);
            let stderr = '';
            browser = spawn(
                chrome,
                [
                    '--headless=new',
                    '--remote-debugging-port=0',
                    '--no-first-run',
                    '--no-default-browser-check',
                    '--disable-background-networking',
                    '--disable-sync',
                    '--disable-component-update',
                    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
                    `--user-data-dir=${profile}`,
                    url,
                ],
                { stdio: ['ignore', 'ignore', 'pipe'] },
            );
            browser.stderr.on('data', chunk => {
                stderr = (stderr + chunk).slice(-6000);
            });
            browser.once('error', rejectResult);
            browser.once('exit', code =>
                rejectResult(new Error(`Chrome exited (${code}): ${stderr}`)),
            );
            timer = setTimeout(
                () =>
                    rejectResult(
                        new Error(
                            `Browser tests timed out; requests: ${requests.join(', ')}; ${stderr}`,
                        ),
                    ),
                45_000,
            );
            const { results, runtimeErrors } = await completed;
            assert.deepEqual(runtimeErrors, [], 'Unhandled browser errors');
            assert.equal(results.length, caseNames.length);
            for (const [index, name] of caseNames.entries()) {
                await t.test(name, () => assert.equal(results[index], null, results[index]));
            }
        } finally {
            clearTimeout(timer);
            if (browser?.pid && browser.exitCode === null && browser.signalCode === null) {
                await new Promise(resolve => {
                    browser.once('exit', resolve);
                    browser.kill();
                });
            }
            await vite?.close();
            await rm(profile, { recursive: true, force: true });
        }
    },
);
