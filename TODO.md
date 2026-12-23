# TODO

Open work only. Remove an item when it is done; keep it only if it records a decision or the state of a multi-step task. Larger designs live in `docs/improvement-ideas.md`; what players can and cannot do is in `README.md` ("What is NOT present").

## Next step

- [ ] **Crafting** - DATA → Crafting lists the workbenches; chemistry and cooking recipes can be crafted (`features/crafting/`, `app/crafting/CraftingPanel.tsx`). Still open: maybe a per-recipe "learned" check (icon toggle, `knownRecipes` in the save) for Rare recipes taught by the GM, which are craftable and marked Rare for now; Nightstalker Blood as a rare material for chems (New Vegas: `miscNightstalkerBlood` may fill the rare-material slots of chem recipes only, not explosives or Syringer ammo; spend generic rare materials first, then the blood; no recipe asks for it by name); mod recipes (crafted onto an item, from Modify), Ammosmith (Settlers: ammo at the weapons workbench, extra CD for more rounds); the Cooking Station recipe (`recipeMiscCookingStation`) sits under the Cooking Station, so building one needs one: check the manual. Design in `docs/improvement-ideas.md` §2.
- [ ] **Mod effects shown as text only** - Dense and Padded (`effectBlastResistance`), Braced (`effectMeleeResistance`), Cushioned (`effectFallResistance`) and Brawling (`effectUnarmedDamage`) are tags with a tooltip: give them a consumer (DR vs Blast/melee/falls, unarmed damage). `qualitySpecialMuzzleMount` (Bracketed barrels) is not enforced: muzzle mods are always offered.
- [ ] **Poison DR** - `legendaryPoisonerArmor` uses `drPoisonAdd:4`, which no code handles: add the operation and add it to `character.poisonResistance` (shown in the top-right corner of the body diagram).
- [ ] **`effectTurbo`** (`modTurbo`) - +2 CD per AP instead of +1: has a tooltip, not applied to damage.
- [ ] **Shredder damage** - `weaponShredder` has a fixed 5 CD; it should equal the host minigun's modified Fire Rate.
- [ ] **Chainsaw melee bonus** - It must not get the wielder's melee damage bonus, but `useWeaponStats` adds it to every close-combat weapon.
- [ ] **Explosives data** - Detonator, Flash Bang and Smoke Grenade have DC 0 instead of "Special"; check Flash Bang's effect, Detonator's range and ammo type (Wanderers).

## Decisions needed

- [ ] **Ammo on a missed shot** - Corebook p.89: the attack itself costs one shot (10 for a Gatling weapon), hit or miss; extra shots only add damage. Today ammo is spent in the damage popup, so a miss is free. To discuss before changing: when to charge the first shot.
- [ ] **Trade prices** - Manual: buy at full price, sell at 25%; an opposed CHA + Barter test moves the price 10% (20% with 2 AP). `TradeItemPopup` starts selling at 100% with an editable rate. Left as is for now (2026-12-22).
- [ ] **Assaultron Head** - Printed in two manuals with different stats (data: -1 DC, +1 FR).
- [ ] **Automatron weapons** (Settlers) - The ones origins grant are robot-only weapons (claw, construction claw, shock hand, smoke claw, self-destruct), plus the Fire Brigadier's axe. Add the others of the Settler's Guide, or leave them out?
- [ ] **Unacquirable weapons and mods** - How to show them (today: `unacquirable` tag, e.g. CryoJet).
- [ ] **Robot effect model** - Robot mod effects (`effectActivationArms`, `effectActivationThrusters`, `effectAimDamageBonus`, `effectHydraulic`, `effectKnurled`, `effectMeleeBonusAP`, `effectPersistentImmunity`, `effectStunResistance`, `effectVoltaic`) are shown as tokens with no consumer. Define item-local, part-conditional, robot-wide, aura, attack-context and turn/scene semantics before implementing; decide between localized `_effect` text and a typed capability model instead of `ifArms:` strings.
- [ ] **Modern Renegade** (`perkModernRenegade`) - +1 AP per rank after an unaimed one-handed ranged hit, which may not be saved. The group pool has no "spend now" AP: decide how to show them (postponed 2026-12-06).
- [ ] **Protect or Destroy, Purpose Expertise** - First AP-bought d20 costs 0 on tests tied to the model's purpose; probably a checkbox in the d20 popup like Aim (postponed 2026-12-06).

## Data audit

Audited against every manual and the errata (2026-12-01/03): all weapon categories in Corebook, Wanderers and Settlers; every mod and crafting table; food, drinks, chems; ammo and Corebook gear. Official errata win over the manuals (`docs/errata-applied.md`).

- [ ] **New Vegas small guns** - Placeholder descriptions, rarity and ammo type unverified for the 16 New Vegas guns and `.22 Ammo`; all have empty `AVAILABLE_MODS`.
- [ ] **Mod data the manuals do not give** (data left as is):
  - No recipe (complexity/rarity): Shielded Barrel, Full Capacitors, Capacitor Boosting Coil, M79 Long Barrel and Full Stock, every Settlers weapon mod, Royal Flush mods, robot Behavioral Analysis / Diagnosis / Hazard Detection / Integral Boiler. Existing `COMPLEXITY` values have no source; their `RARITY` is `-`.
  - Laser RCW Recycler: the recipe (3, Uncommon) is printed only under the Recharger Pistol; the other copies use `-`.
  - Legion torso materials use the general Corebook weight/cost multiplier; Wanderers p. 88 does not repeat the rule. The Survival SPECIAL pairing is unresolved.
- [ ] **Install skill vs recipe skill** - Mods have one `SKILL`, the recipe's, used for the install test in `ModifyItemPopup`. Two cases differ: every Energy Weapons mod is installed with Science (Corebook), but the recipe table crafts grips, stocks and sights with Repair (and energy weapons share the small-gun sights and grip, `repair`); Shrouded (`modShroudedWoodArmor`) is installed with Repair but crafted with Survival (Wanderers). Keep `SKILL` for installing and add the recipe skill, or pick the install skill from the weapon.
- [ ] **Persistent damage type on mods** - Electrified Serrated Blade (Physical), Poisoned (Poison) and Ignition Module (Energy) give Persistent of a given type; the data has a plain `effectPersistent`.
- [ ] **Stealth Blade** (`modStealthBladeCombatKnife`) - +2 CD on Sneak Attacks is only in its description, not in `EFFECTS`.
- [ ] **Italian mod descriptors vs Corebook ITA** - Mostly gender agreement ("Lunga" vs "Lungo"), plus Baton Electrified ("Fulminante"), Junk Jet Electrification Module ("Elettrificato"), Bull Barrel, Comfort Grip.
- [ ] **Aluminum Baseball Bat** - Its mods should need Blacksmith 1 (today they share the Baseball Bat mods). Mod perk requirements are shown in `ModifyItemPopup`, not enforced (house rule).
- [ ] **Robot origins other than Mr Handy** - Missing: the Securitron's Mk II operating system (missile and grenade launchers), mounting any weapon on an arm, swapping body parts (Settler's Guide), dedicated SVGs.

Decided values and deliberate rule changes are in `README.md` → "House rules and rulebook interpretations": do not reopen them here. Errata-driven values (Burst on the Wanderers automatic receivers, Two-Handed on the Full Stock) are in `docs/errata-applied.md`.

## Rules not implemented

Perk and trait coverage is tracked in `README.md`.

- [ ] **Origin trait mechanics** - Hidden & Hunted (cache contents, exposure, faction hostility, bounty hunters), Trying to Make a Difference (intimidation), Winding Way of the Great Snake (poison crafting), Come Rain or Shine (travel AP, complications), Part of the Family (Omertas and White Glove Society benefits), United We Stand (cover, outnumbered, settlements), The Chain that Breaks (salvage), Rad Sponge (Radiation Points).
- [ ] **Injury penalties** - Added by hand from the body diagram (`InjuryPopup`) and shown; the penalties are not applied to rolls and the damage flow does not offer an injury on a critical hit (Corebook p.34).
- [ ] **Aid item consumption** - The Use button is a stub (`consumeItem` in `useInventoryActions.ts` shows "coming soon"): no HP, rads, effects or durations.
- [ ] **Syringer rounds** - The 9 rounds are inventory only: the Syringer fires generic "Syringer Ammo" and no round effect is applied.
- [ ] **Magazines** - Items only. Missing: a "read" action, saved state per issue (read / used / learned, needs a `SAVE_VERSION` bump), learned perks as feats, Comprehension and Scrounger re-rolls.
- [ ] **Rare perks** - Reading a rare book unlocks its perk. Arms Breaking, Exploding Palm, Hack and Slash and Retribution have buttons; the other 17 have no mechanics. Master Infiltrator has no rare book.
- [ ] **Special qualities with no code** - Text only in the tag tooltip: New Vegas `qualitySpecialFigaro`, `Maria`, `GoldenGloves`, `GreasedLightning`, `RiotGearHelmet`, `BoomerJumpsuit`, `GreatKhanArmor`, `PowderGangerOutfit`, plus `Pulse`, `FusionCoreSlot`, `Targeting`, `RobotResistanceField`, `RobotStealthField`, `RobotTeslaCoils`, the robot modules (`RobotRadiationCoils`, `RobotIntegralBoiler`, `RobotRegenerationField`, `RobotBehavioralAnalysis`, `RobotDiagnosis`, `RobotHazardDetection`, `RobotHacking`, `RobotLockpick`, `RobotReconSensors`). (Noisy, Disarm, RerollHitLocation and Adds are handled.) The All-American's Special (Aim: +2 Physical DR until your next turn) is only in its description: give it a `qualitySpecialAllAmerican` like Maria and Figaro.
- [ ] **"Special:" rules only in descriptions** - No tag and no code: Alien Blaster, Junk Jet, Bottlecap Mine, Powder Charge, Dynamite, Smoke Grenade, Detonator, Chinese Stealth Armor, Diving Suit, NCR Ranger armor, Utility Coveralls (+carry weight), Hunter's Pelt, the clothing and hat re-rolls (casual, formal, lab coat, heavy coat, fatigues, underarmor, King's and Ranger outfits, Nuka Girl), Gas Mask, Potted Meat. Plasma weapons have both damage types; taking the lower resistance is left to the table.
- [ ] **Lightweight Mini-Nuke** - Decay (6 h, 12/24 h with Nuclear Proliferator 2/3) only in the description.
- [ ] **Power armor** - Frames, pieces, piece HP and the critical-hit damaged state work (`features/item/powerArmor.ts`). Missing: fusion core charges (a worn frame counts as powered), the sealed environment, falling-damage immunity and power armor mods (no STR 13 from Motion-Assist Servos). Plan: `docs/power-armor-plan.md`. Also missing items that carry mods: wearable Robot Armor (Wanderers) and the Settlers robot Claw (Shock, Stun mods).

## Map

- [ ] **Capital Wasteland markers** - The map image is there but `capitalWastelandMarkers` is empty. Commonwealth markers (224) unlock by code and from the Overseer; their coordinates still need a check.

## Games (DATA → Games)

- [ ] **Multiplayer gambling** - Group rules (Royal Flush p.50-51 with New Vegas p.19): **Us vs the House** (one test led by a character, assisted by the others, +1 difficulty per two assisting) and **Each for their own** (opposed test; most successes win The Pot; ties re-roll among the leaders; extra d20s only by giving AP to the GM, never from the pool). Poker uses Each for their own. Each player rolls on their own device.
- [ ] **Multiplayer table games** - Blackjack, poker and Caravan between party members, with the Overseer as dealer.
- [ ] **More holotape games** - Original games in the genres of the Fallout 4 holotapes, not copies: climbing platformer, timed side-scroller, row shooter, short text adventure. Monochrome look, best score on the device.

## Code

- [ ] **Format check** - `npm run format:check` flags 18 files under `src/` (feats, map markers, locale processors, shared hooks and UI): run `npm run format` on them.
- [ ] `FIRE_RATE` is `number | '-'` (`features/item/schemas/weapon.schemas.ts`): use `number | undefined`.
- [ ] `ModItem.PERKS` should be typed with perk IDs (`features/item/types.ts`).

## UI and PWA polish

- [ ] **Mod descriptions** - The `_description` of regular mods is never shown (only legendary ones are), yet many hold the rule (e.g. Stealth Blade). Show it in the mod tooltip of `ModifyItemPopup`, with the recipe rarity.
- [ ] **Dice not bought** vanish abruptly once the d20 roll is made (`D20Popup`): animate it.
- [ ] **Manifest screenshots** (`vite.config.ts`) declare 1080x1920, but the files are 577x1281, and `boot_screen.png` is declared `image/jpeg`: browsers may drop them. Add `form_factor: narrow` and the existing `docs/desktop_mode.jpg` (1280x800) as `wide`.
- [ ] **Icons** - Only two `purpose: 'any'` PNGs: add maskable versions (https://maskable.app/).
- [ ] **Mojave map** - `img/png/map.png` (1.8 MB) is the last map not in WebP.
- [ ] Hide the browser navigation bar in mobile non-PWA mode (?).
