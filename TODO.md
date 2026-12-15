# TODO & Project Status

## Developer Notes
Things to fix:
- FIRE_RATE is number | - ... can we do at least number | undefined?
- Don't allow same customName for 2 different CustomItems (customName is object ID)
- modLargeMagazine requires either perkGunNut 1 or 2 (different values on different tables)
- `type-check` still reports pre-existing generated-data/schema typing issues; keep separate from the data audit.

## To check
- [x] Confirm mod IDs are unique across the source catalog. Similar names remain distinct where the manuals or item compatibility make them distinct.
- [x] Confirmed `modFlashHider` and `modMuzzleBreak` represent the same manual mod. The obsolete ID was removed and existing saves migrate idempotently to `modMuzzleBreak`.
- [ ] Reconcile the remaining same-name/different-item pairs below against each manual and document whether they are intentionally distinct:
  - `modFullStock` / `modFullStockEnergy`
  - `modFullStock` / `modFullStockM79`
  - `modSharpshootersGrip` / `modMarksmanGripEnergy`
  - `modShortScope` / `modShortScopeEnergy`
  - `modShortNightVisionScope` / `modShortNightVisionScopeEnergy`
  - `modReconScope` / `modReconScopeEnergy`
  - `modLongScope` / `modLongScopeEnergy`
  - `modLongNightVisionScope` / `modLongNightVisionScopeEnergy`
  - `modReflexSight` / `modReflexSightEnergy`
  - `modSpikedWalkingCane` / `modBarbedWalkingCane`
  - `modElectrified` / `modElectrifiedBlade`

# Data Validation

Official errata (Errata Log V6, 2026) are applied and take precedence over the manuals: see `docs/errata-applied.md` before reverting a value that differs from a guidebook.
Data was imported using AI tools, so values remain subject to manual guidebook verification.
### Small Guns
- [x] Corebook
- [x] Wanderer DLC
- [x] Settlers DLC 
- [ ] Verify the placeholder descriptions, mod availability/effects, rarity, `RARITY_TO_FIND`, and ammo type for these New Vegas DLC items against the physical manual: `.45 Auto Pistol`, `.45 Auto SMG`, `10mm SMG`, `9mm SMG`, `Brush Gun`, `Caravan Shotgun`, `Lever-Action Shotgun`, `Marksman Carbine`, `Pump-Action Grenade Launcher`, `Ranger Sequoia`, `Riot Shotgun`, `Service Rifle`, `Silenced .22 Pistol`, `Single Shotgun`, `Trail Carbine`, `Varmint Rifle`, and `.22 Ammo`.
- [ ] TODO decide what to do about Smoke Claw
- [ ] TODO decide what to do with MrHandy's Automatic 10mm
### Big Guns
- [x] Corebook
- [x] Wanderer DLC
- [x] Settlers DLC
- [ ] TODO decide what to do with MrHandy's Flamethrower
### Energy Weapons
- [x] Corebook
- [x] Wanderer DLC
- [x] Settlers DLC
- [ ] TODO decide what to do with MrHandy's Laser Emitter
- [ ] TODO decide what to do with Assaultron Head (present in 2 manuals, currently -1DC, +1FR)
- [x] Tesla Rifle (present in 2 manuals): uses Wanderers stats, documented in README
### Melee Weapons
- [x] Corebook
- [x] Wanderer DLC
- [x] Settlers DLC (No weapons except for Automatron's)
- [ ] TODO aluminum bat should install mods only with Blacksmith 1
- [ ] TODO decide what to do with MrHandy's Pliers and Circular Saw
- [ ] TODO decide what to do with Automatron's Weapons (Settlers DLC)
- [ ] TODO decide what to do with mod and unacquirable weapons
### Throwing Weapons
- [x] Corebook
- [x] Wanderer DLC (No weapons)
- [x] Settlers DLC (No weapons)
### Explosives
- [x] Corebook
- [x] Wanderer DLC
- [x] Settlers DLC (No weapons)
- [ ] TODO Detonator, Flash Bang and Smoke Granade should be Special DC and not 0
- [ ] TODO Flash bang wrong effect, detonator wrong range
- [ ] TODO check ammo type for detonator
### Bows
- [x] Corebook (No weapons)
- [x] Wanderer DLC
- [x] Settlers DLC (No weapons)

## Mods
The source catalog has been audited in stages. A checked category means names, values, availability, IDs and guidebook references were reviewed; it does not mean every rule effect is implemented in the application.

- [x] Corebook mods: small guns, energy weapons and melee weapons
- [x] Royal Flush melee mods
- [x] Corebook robot armor and module catalog, including robot-part availability and duplicate-reference checks
- [x] Full audit (2026-12-01) of every mod table and crafting table in Corebook, Wanderers, Settlers, New Vegas, Royal Flush and GM Toolkit, plus errata. `RARITY` = complexity, `RARITY_TO_FIND` = Common/Uncommon/Rare (column added to every mod CSV). Weapon-specific mods have their own IDs (Assaultron Blade, Rubber Chicken, Juggling Pin, M79 Full Stock, Laser RCW Recycler per weapon). Added the New Vegas weapon mods and Scout Armor materials.
- [ ] **Mod data the manuals do not give** (left as is, decide together):
  - No crafting recipe (complexity/rarity): Shielded Barrel, Full Capacitors, Capacitor Boosting Coil (errata adds only stats), M79 Long Barrel and Full Stock, every Settlers weapon mod (Acid Soaker, Alien Blaster, Broadsider, Cryolator, Harpoon Gun), Royal Flush mods, robot Behavioral Analysis / Diagnosis / Hazard Detection / Integral Boiler mods. Existing `RARITY` values for these have no source; new rows use `-`.
  - Laser RCW Recycler: the recipe (3, Uncommon) is printed only under the Recharger Pistol. Recharger Rifle, LAER and Laser RCW copies use `-`.
  - New Vegas K9000 and Zap Glove mods: the manual gives no slots. Mentat Chow = receiver, Resla Roil = capacitor, Zap Glove mods = melee slot (mutually exclusive).
- [ ] **Manual conflicts** (data unchanged):
  - Board Bladed cost: EN +10, ITA +12 (data 12).
  - Pipe Wrench Heavy weight: EN +7, ITA +0.5 (data 0.5).
  - Machete Serrated Blade perk: stat table Blacksmith 2, recipe Blacksmith 1 (data 1).
  - Chainsaw Flamer perk: stat table Blacksmith 3, recipe Blacksmith 2 (data 3).
  - Mentat Chow perk: stat table Science! 2, recipe Science! 1 (data 2).
  - Pocketed / Deep Pocketed perks: EN recipe `–` / Armorer 2, ITA stat table Armaiolo 1 / Armaiolo 1 (data `–` / Armorer 2).
- [ ] **Missing items that carry mods**: wearable Robot Armor (Wanderers, own material mods), Settlers robot Claw (Shock Mod, Stun Mod), power armor (not modeled).
- [ ] **New Vegas small guns** still have empty `AVAILABLE_MODS`.
- [x] **English descriptors follow the manual "Name Prefix"** (48 fixed 2026-12-01; `guidebooks/tools/diff_mods.py | grep DESC` must stay empty). Two prefixes are copied as printed although they look like typos: "Snub-noses" (Snubnose Barrel) and "Bayoneted Shredding" (Minigun Shredder, Missile Launcher Bayonet; the ITA manual has "Con Baionetta Triturante" for both).
- [ ] **Italian descriptors vs Corebook ITA "Descrittore"** (`local_data/guidebooks`): mostly gender agreement (manual "Lunga", data "Lungo"), plus Baton Electrified ("Fulminante" in the manual), Junk Jet Electrification Module ("Elettrificato"), Bull Barrel and Comfort Grip. Melee, armor and robot IT names are weapon-specific by design and are not compared.

- [x] **Wanderers Legion and Wood materials** - Added the source-backed Legion and Wood pieces/materials. Legion torso materials currently use the same weight/cost multiplier as other torso material mods, following the general Corebook rule. Wanderers p. 88 does not repeat that clause for Legion Armor; verify whether this is an editorial omission or an intentional exception. The Survival SPECIAL pairing remains unresolved.

- [x] **Royal Flush weapon mods** - Added source-backed CSV definitions and bilingual localization for `modSpikedPuncturing` (Golf Club, Weighted Rubber Chicken), `modBladedSharp` (Golf Club, Juggling Pin), `modHeavyClub` (Golf Club), `modExtraWeighty` (Weighted Rubber Chicken), and `modPartyFavor` (Juggling Pin). Party Favor now changes the calculated weapon category to Explosives and adds Blast/Thrown.

- [x] **Missing mod availability** - Added the Corebook Muzzle Break definition and exposed the existing Hacking Module and Shadowed Metal Robot definitions on the robot body, eliminating unresolved `AVAILABLE_MODS` references.

- [x] **Robot names and descriptions** - English names and narrative descriptions were aligned with the English Corebook. Italian names/descriptions were checked against `Corebook ITA.md` and preserved where the Italian manual uses different terminology.

- [x] **Mod weights** - Newly added/changed English-manual weights use the project's halved-weight convention.

- [x] **Saved-character compatibility** - Added the Flash Hider → Muzzle Break migration without changing stable IDs for the other existing mods.

- [ ] **Unsupported mod effects** - `meleeResAdd`, `explosiveResAdd`, `fallDamageResAdd`, and `unarmedDamageAdd` remain explicit source effects but need dedicated character schema/calculation fields. Robot effects such as `effectActivationArms`, `effectActivationThrusters`, `effectAimDamageBonus`, `effectHydraulic`, `effectKnurled`, `effectMeleeBonusAP`, `effectPersistentImmunity`, `effectStunResistance`, and `effectVoltaic` are retained/displayed as tokens but do not yet have complete gameplay consumers.

## Food, Drinks and Chems

- [x] Full audit (2026-12-03) of every food, drink, chem and "other consumables" table in Corebook, Wanderers, Settlers, New Vegas and Royal Flush, plus errata: HP, irradiated, addictive, duration, weight (halved), cost, rarity and effects. All existing items match. Preserved/fresh variants follow the Corebook rule (not irradiated, rarity +1). `durationShort` is the manual's "Brief".
- [x] **Added (2026-12-03)**: Bighorner Meat, Bighorner Steak, Mushroom Cloud ("Fungo Atomico", New Vegas IT name), Critter Meat (Royal Flush), Super Chem Mk I and Survival Syringe (Wanderers perk recipes: cost and rarity `-`, so a rarity filter hides them). Their IT texts are our own translation, except Bighorner and Fungo Atomico, which follow the New Vegas IT names. The perks that unlock the two chems (Brawling Chemist, Survival Shortcut) are not in the app.
- [x] **Not consumables**: New Vegas Nightstalker Eggs/Blood and the Royal Flush camping gear were added as gear (see "Ammo and Other Gear" below).
- [ ] **Manual conflicts** (data unchanged):
  - Stimpak Diffuser: EN chem table cost 200, weight <1; EN "other consumables" table and ITA table cost 100, weight 1 lb (data 100 / 0.5).
  - Wanderers Gecko Meat: irradiated printed as "CD" with no number (data 1).
  - Marklee Magic heals "2 CD" HP: the HP column cannot hold dice, so data has HP 0 and the heal in the effect text.

## Ammo and Other Gear

- [x] Audit (2026-12-03) of the ammo tables (Corebook, Wanderers, Settlers, New Vegas, Royal Flush) and the Corebook tools/utility and "other consumables" tables, EN and ITA. Weight, cost and rarity match, except the fixes below.
- [x] **Fixed**: .44 Magnum rarity 2 → 3 (EN and ITA agree). EN gear names aligned with the Corebook (IDs unchanged): Lock Pick Set, Deluxe Toolkit, Electronic Lockpicker, Signal Flare, Multi-Tool.
- [x] **Added**: the 9 Corebook Syringer rounds (Berserk, Bleed-Out, Bloatfly Larva, Endangerol, Lock Joint, Mind Cloud, Pax, Radscorpion Venom, Yellow Belly; official ITA names and effects), Royal Flush Tranq Ammunition, Royal Flush camping gear (Camping Tent, Bedroll, Portable Stove, Camouflage Kit, Drip Purifier, Critter Traps, Camping Kit), New Vegas Nightstalker Eggs and Nightstalker Blood. The manual prints no per-round rarity: the rounds use rarity 2 from the Corebook "Syringer Ammo" row. IT names of the DLC items are our own translation.
- [ ] **Syringer rounds are inventory-only**: the Syringer still fires the generic "Syringer Ammo"; picking a round and applying its effect (Persistent, Stun, +CD) is not modeled.
- [ ] **Not added**: Wanderers loot tables (ITEM | COMPONENTS | WEIGHT | COST, e.g. Medical Equipment p.129: Bandages, Bone Saw, Scalpel…) are junk to scrap, not gear.
- [ ] **Manual conflicts** (data unchanged):
  - 40mm Grenade Round cost: Settlers 2, Wanderers and New Vegas 20 (data 20).
  - Generic "Syringer Ammo" cost: manual "Varies" (data `?`).
  - Cazadores Sting rarity 3 (data): the Wanderers table prints no rarity.
- [x] Backpack effect texts use `STR x [[wt:N]]` (2.5 / 5 kg internal scale) in both languages, so they follow the weight unit setting.

- [ ] **Robot effect model** - Before implementation, define separate semantics for item-local effects, part-conditional effects, robot-wide aggregate effects, auras, attack-context rules and turn/scene rules. Decide whether unsupported rules should use localized `_effect` text and/or a typed capability model rather than unrestricted `ifArms:` strings.

## 🔥 High Priority
- [x] **CryoJet** - Cryojet is a robot only weapon, should not be visible to normal users (done: tagged `unacquirable` in `energyWeapons.csv`)

### Game Features
- [ ] **qualityAccurate effect** - Implement accurate weapon quality
- [ ] **Weapon mods** - Finish implementing mods (some effects currently do nothing) 
- [ ] **Consumable items** - Proper aid item consumption mechanics
- [ ] **Traits** - Keep adding traits (some traits missing and some need implementation)
- [ ] **Poison rules integration** - Decide how poison immunity and level-scaled poison resistance should be represented in damage calculations and exposed in the character UI. `hasPoisonImmunity` and `poisonResistance` currently have no complete consumer path. Apparel and legendaries that give Poison DR (e.g. Poisoner's armor, +4 Poison DR, currently written as the non-existent `drPoisonAdd:4`) need a poison DR operation and must add to the character's poison resistance.
- [ ] **Incomplete origin trait mechanics** - Implement the remaining rules for Hidden & Hunted (supply caches, identity exposure, faction hostility, and bounty hunters), Trying to Make a Difference (Speech rerolls, intimidation difficulty, and non-lethal/Luck rules), The Winding Way of the Great Snake (poison crafting), Come Rain or Shine (travel AP and complications), and Part of the Family (family selection and family-specific benefits)
- [ ] **Perks** - Keep adding perks (some perks missing (dlc) and some need implementation)
- [ ] **Effects and Qualities** - Check that all Effects and Qualities are implemented (some may not be)
- [ ] **Crafting** - Chemistry and cooking recipes are in `data/sources/recipes/*.csv` (dataset `recipes`, checked by `recipe_issues` in `scripts/data_pipeline_common.py`) and compiled into `src/data/recipes.json`, with their new ingredients in `other/misc.csv` (2026-12-06). Nothing in the app reads them yet: the crafting UI is still to come (design in `docs/improvement-ideas.md` §2). Check whether the Cooking Station recipe really needs a cooking station (`recipeMiscCookingStation`).
- [ ] **Lightweight Mini-Nuke** (`weaponLightweightMiniNuke`, Wanderers) - Its decay (useless 6 h after crafting, 12/24 h with Nuclear Proliferator 2/3) is only in the description.
- [ ] **AP: Protect or Destroy, Purpose Expertise** (`traitProtectOrDestroy_purposeExpertise`) - The first d20 bought with AP costs 0 on tests tied to the model's purpose. The app cannot tell which tests those are: probably a checkbox in the d20 popup, like Aim. Postponed (2026-12-06).
- [ ] **AP: Modern Renegade** (`perkModernRenegade`) - A successful attack with a one-handed ranged weapon, without aiming, scores +1 AP per rank that may not be saved. Not added to the group pool for now, because the pool has no notion of AP to spend at once; decide how to show them first (2026-12-06).

### UI/UX Fixes
- [ ] **Remove unrolled dice** - Make the change smooth
- [ ] **Weight unit setting** - Add a persisted kg/lb setting and format all weight values, inputs, calculations, and localized descriptions consistently. Decide whether to use real conversion (1 kg = 2.20462 lb) or the game's current 2:1 weight scale before implementation.

## 🎯 Medium Priority

### Armor System
- [ ] **Armor dataset** - Complete armor data implementation (names for synthetic pieces + power armor). Power armor stats are in `data/sources/apparel/powerArmor.csv` (Corebook p.131), not yet in `manifests/data.json`: when power armor is modeled, add it to the manifest with a paired `powerArmor.json` (EN/IT names) and to `i18n.json`, and decide frame and piece HP rules.
- [ ] **Robot apparel rules audit** - Verify remaining origin-specific anatomy and armor restrictions against the manuals, particularly for robot origins other than Mr. Handy. Intrinsic parts are already non-removable, hidden without clearing their saved configuration after an origin change, and normalized to equipped when active.

### Map System
- [ ] **Map markers** - Improve + add all markers
- [ ] **Non-Mojave locations** - Complete and verify Commonwealth marker coordinates, add Capital Wasteland locations, and enable region-specific location unlocking once those datasets are ready. Non-Mojave unlocking is intentionally unavailable for now.
- [x] **Reactive map-region settings** - Share persisted settings through `useSyncExternalStore` so mounted maps and region selectors react to same-window and cross-window changes without duplicating settings state. Keep the map and unlock controls within a non-scrolling panel.
- [ ] **General map improvements** - Polish and features

## 🔮 Low Priority / Future

### Syringer ammo
- [x] The 9 Corebook Syringer rounds are in `data/sources/other/ammo.*` (2026-12-03). Their effects on the weapon are not modeled yet (see "Ammo and Other Gear").

### Special qualities (`qualitySpecial*`)
New Vegas specials are shown as text-only qualities: Figaro, Maria, Golden Gloves, Greased Lightning, Riot Gear helmet, Boomer Jumpsuit, Great Khan Armor, Powder Ganger Outfit. Their rules are readable in the tag tooltip, but the effects are not applied automatically yet: implement them.

### Mods pass: text vs EFFECTS mismatches (found 2026-11-28)
Still open (manual references in brackets):
- `modTurbo`: `effectTurbo` (+2 CD per AP instead of +1) has a tooltip but is not applied to damage yet.
- `legendaryPoisonerArmor`: see Poison rules integration.
- Raider armor materials Welded/Annealed/Tempered/Hardened vs manual Welded/Tempered/Hardened/Buttressed [Corebook 8231-8234].

Intended, do not change: Laser Musket and Assaultron capacitors (`fireRateAdd`), Burst on the Wanderers automatic receivers (errata), Two-Handed on the Full Stock (errata).

### Shredder damage
The Shredder deals damage equal to the minigun's Fire Rate, which mods can change. `weaponShredder` has a fixed 5 CD (the base minigun Fire Rate): derive it from the host weapon's modified Fire Rate in code.

### Rare perks (Wanderers DLC)
The 21 rare perks are in `perks.csv` with `"rarePerk": true` in REQUISITES (Retribution is `perkRareRetribution`, because Settlers already has a different `perkRetribution`). The flag shows a "Rare book" badge and is met once the perk is in `unlockedRarePerks` (saved on the character). Reading a rare book from its card (`readRareBook` in `inventoryOps.ts`) uses up one copy and adds its perk there; it does not take the perk. Rare books (`data/sources/other/rareBooks.csv`) point to their perk through `RARE_PERK`. Master Infiltrator is a rare perk with no rare book in the table. Arms Breaking, Exploding Palm and Hack and Slash spend their AP from the damage popup and Retribution adds its AP and HP from a ▶ button; their effects on enemies are applied at the table. The other rare perks have no mechanics yet.

### Magazine perks
Magazine issues are items (`data/sources/other/magazines.csv`, one per issue, text in `_effect` and `_learned`). Missing: a "read" action, saved state per issue (read / used / learned, needs a `SAVE_VERSION` bump), learned perks as feats, Comprehension and Scrounger re-rolls.

### Polish & Enhancement
- [ ] **Image optimization** - Serve images as WebP instead of JPG
- [ ] **Icon uniformity** - Make all icons uniform (https://maskable.app/)
- [ ] **Desktop screenshots** - Add desktop PWA screenshots
- [ ] **Form factor** - Add "form_factor: narrow/wide" to manifest for mobile/desktop screenshots
- [ ] **Navigation bar** - Remove from viewport in mobile non-PWA mode (?)

### Language & Accessibility
- [ ] **Complete English translations** - Finish incomplete translations
- [ ] **Remove hardcoded text** - Any remaining Italian/English phrases
- [ ] **Keyboard navigation** - Full keyboard support

### Advanced Features
- [ ] **Character progression** - Leveling system, perk selection
- [ ] **Campaign management** - Multiple campaigns/sessions
- [ ] **Statistics tracking** - Roll history, character stats

### Games (DATA → Games)
- [ ] **Multiplayer gambling rolls** - Today every gambling roll is one character against the house or a GM-rolled opponent. Add the group rules (Royal Flush p.50-51 combined with New Vegas DLC p.19): **Us vs the House** (one test led by a character and assisted by the others, +1 difficulty for every two assisting) and **Each for their own** (opposed test between all players; the most successes win The Pot; on a tie the players with fewer successes drop out and the others roll again; extra d20s only by giving AP to the GM, never from the group pool). Poker uses Each for their own by default. Needs the party: each player rolls on their own device.
- [ ] **Multiplayer table games** - Blackjack, poker and Caravan between party members (and the Overseer as the dealer), not only against the computer.
- [ ] **More holotape games** - Original Pip-Boy arcade games, in the genres of the Fallout 4 holotapes but not copies of them: a climbing platformer (Red Menace), a side-scroller collecting bobbleheads against a timer (Pipfall), a row shooter defending buildings (Zeta Invaders), a short turn-based or text adventure (Grognak & the Ruby Ruins). Monochrome Pip-Boy look, best score kept on the device like Scav Dash and Sky Sentry (missile defense, done).

### Injuries
- [ ] **Apply injury penalties** - Injuries are tracked per location (STAT → body diagram) but their penalties (Corebook p.34) are only shown. Apply them to the rolls they affect and add an injury from a critical hit in the damage flow.
