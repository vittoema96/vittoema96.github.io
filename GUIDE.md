How to use the Pip-Boy 3000, tab by tab. For what the app does not do yet, see [What is NOT present](README.md#what-is-not-present) in the README; for quick answers, see the [FAQ](FAQ.md).

**Contents:** [Getting around](#getting-around) · [Header](#header) · [STAT](#stat) · [Dice rollers](#dice-rollers) · [INV](#inv) · [DATA](#data) · [MAP](#map) · [Companion](#companion) · [Settings](#settings) · [Party and Action Points](#party-and-action-points-pa) · [Overseer console](#overseer-gm-console-beta)

---

# Getting around

The tabs are at the top: **Companion** (person icon, only when the character has a companion), **STAT**, **INV**, **DATA**, **MAP** and **Settings** (gear icon).

On mobile, one tab is displayed at a time. On desktop-sized screens, STAT stays in the left panel while the other selected tab appears on the right.

| **Mobile** | **Desktop** |
| :---: | :---: |
| ![Stats Tab](./public/docs/stat_tab.jpg) | ![Desktop Layout](./public/docs/desktop_mode.jpg) |

A **dot on the STAT button** means you have SPECIAL or skill points still to assign; it changes colour when you spent too many.

---

# Header

- **AP box** (left): the Action Points. Tap it to change them. See [Party and Action Points](#party-and-action-points-pa).
- **HP, Caps, Weight** (right): tap anywhere on them to open the **Edit** popup.
    - Max HP changes colour when you have rads; the weight changes colour when you carry too much.

![Header popup](./public/docs/header_popup.jpg)

The **Edit** popup has:

- **HP**, **Max HP bonus** and **Radiation** (rads lower your max HP). Losing 5 or more HP at once shows a reminder that you may have suffered an injury.
- **Luck**: your current Luck points.
- **Currency**: Caps, NCR Dollars, Legion Denarius and Pre-war Money, each with its exchange rate to caps (`X : 1`, editable) and the **Total** in caps.

Every field accepts an absolute value (`12`) or a change (`+3`, `-2`).

> **Only caps can be spent in the app.** The other currencies are kept here for tracking only: buying, selling and mods always use caps. To pay with another currency, lower its amount here by hand.

---

# STAT

![Stats Tab](./public/docs/stat_tab.jpg) ![Stats Tab 2](./public/docs/stat_tab2.jpg)

- **S.P.E.C.I.A.L.**: the seven gears. The inner circle of Luck shows your current Luck: tap it to refill it to the maximum.
- **Defense, Initiative, Melee Damage**: calculated for you. Initiative changes colour when you are encumbered, and again when you cannot move.
- **Active effects**: global effects of your equipped armor, encumbrance and addictions. Tap a tag for its description; use `+` to add an addiction, long-press it to remove it.
- **Body diagram**: the damage resistances of each location (∞ = immune). The small box with the skull in the top-right corner is the poison resistance, one value for the whole body.
- **Skills**: tap a skill to open the [D20 roller](#d20-roller). The checkbox marks a Specialty. The **Nd6** and **Nd20** icons next to the title roll plain dice.

### Edit Stats

Press **Edit Stats** at the bottom to change SPECIAL, skills and specialties. The points left are shown at the top; tap a gear or a skill and use the bar at the bottom to change it. The **Implants** list (homebrew) is shown only here: install an implant for free or **Buy** it. Press **Stop Editing** when you are done.

### Injuries

Tap a location on the body diagram to **Add injury**, then **Treat**, **Reopen** or **Heal** it. The badge on the location shows an open (droplet) or treated (bandage) injury. Each location has one injury at most, except Mr Handy's arms: pick the arm with the buttons at the top, each arm has its own injury, and the badge counts the injured arms. The penalties are shown, not applied.

### Wearing power armor

Power armor frames and pieces are in the item lists. Pieces are mounted only on a worn frame (NCR Salvaged pieces also go on without one with STR 9+). Each piece shows its health points on the body diagram, and they can be changed, with the critical-hit damaged state, from the body part or from the item card. An intact piece gives its damage resistances to its location; a damaged one leaves the wearer's own.

---

# Dice rollers

### D20 roller

Open it by tapping a skill, a weapon's attack button, or a ▶ action.

![Attack roll popup](./public/docs/d20_attack.jpg)

- The **target number** (skill + SPECIAL) is calculated for you. You can pick a different SPECIAL, or tick Luck to use it instead (it costs 1 Luck).
- Two d20s are always rolled. Tap a `+` die to buy more: 1, 2, then 3 AP each. If the pool has fewer, the rest is paid by giving AP to the GM.
- Set a **difficulty** to know whether you succeeded: the extra successes become AP when the popup closes. With `–` the popup only counts successes.
- Every attack has **Aim**, **Sneak Attack** and **Hit Location**. Choosing a location adds 1 to the difficulty (unless a perk such as Center Mass or Hobbler says no): set the difficulty the GM tells you without it.
- Below them are the options from your perks and traits: conditions only you can confirm, such as an Insect target with Entomologist. Skill tests have them too (an opposed test with Smooth Talker, an injury to treat with Medic). An option that needs one SPECIAL appears only while you roll with it, like **Mutated human** with Class Freak on CHA tests. Some appear only while Aim is ticked, like **Within Close range** with Awareness. The text on the right says what each option gives.
- The strip above the buttons shows what the roll spends: `24 → 23`. After a success it also shows the AP the pool will gain.
- After the roll, select dice and **Reroll** them: each costs 1 Luck, unless a perk gives free re-rolls.
- On an attack, **Damage** opens the D6 roller.

### D6 roller

![Damage roll popup](./public/docs/d6_damage.jpg)

- Damage dice plus **extra dice** (the cost is shown under each die): ammo for weapons with a Fire Rate, AP for melee, unarmed and thrown weapons.
- A **Sneak Attack** gives the Vicious effect, or 2 more dice when the weapon already has it.
- The **hit location** is the one you chose in the D20 roller, or is rolled for you; pick the type of body under it (humanoid, Mr Handy, securitron).
- The result shows the damage, the effects (with their explanation) and the extra hits.
- Perk and weapon buttons (Gun Fu, Suppressor, Quick Hands…) appear at the bottom when they can be used.

---

# INV

![Inventory Tab - Weapons](./public/docs/inv_tab_weapons.jpg) ![Inventory Tab - Apparel](./public/docs/inv_tab_apparel.jpg)

The sub-tabs are **Weapons**, **Apparel**, **Aid**, **Ammo** and **Other**. Sort the list with the buttons at the top (tap again to reverse), filter it by category with the funnel, and add items with `+`. Equipped items always come first.

- **Tap** an item to open its card at the bottom:
    - the big button attacks with a weapon, equips apparel or reads a rare book (aid items cannot be used yet);
    - **Show Description** shows its text;
    - the **wrench** opens **Modify**, for weapon and armor mods.
- **Long-press** an item to rename it (pen), **Sell** it (caps), **Send** it to a party member (paper plane) or delete it (trash).

### Adding items

Press `+` next to the sub-tabs:

- **List**: choose type, rarity and item, then the quantity. **Confirm** adds it for free, **Buy** pays for it. Weapons and armor can get their mods here too, for free.
- **Custom**: make your own item. Its stats are yours: they are not checked against the rulebook.

### Modifying weapons and armor

Tap the item, then the **wrench**. Choose a mod for each slot: the preview shows the new values. Tick the caps box of a slot to pay for that mod; the skills needed to craft it can be rolled from the popup.

Armor and Power Armor pieces (not clothing) can also get a **legendary property** that fits their location, with +1 Physical and Energy resistance.

**Robots:** the body parts of a robot character are in **Apparel**. Tap one, then the wrench, to choose its plating and armor; robot modules go on the main body or torso (3 at most, 2 for a Protectron). The weapons built into a robot come from its origin and traits: they weigh nothing and cannot be sold, deleted or sent.

### Buying and selling

![Selling an item](./public/docs/trade_item.jpg)

Choose the quantity and the price: selling starts at 25% of the list price, buying at 100%. Change it with the ±10% buttons or type it; the **Barter** button rolls the skill. Trades are always paid in caps.

### Rare books

Every Corebook magazine issue and every Wanderers rare book is in the item list (Other → Magazines / Rare Books), with its temporary and learned perk text. A rare book can be read from its card: after confirming the hour spent reading, the book is used up and its rare perk is unlocked. The Wanderers rare perks are in the perk list with a "Rare book" requirement and can be taken once unlocked.

---

# DATA

![Data Tab](./public/docs/data_tab.jpg) ![Data Tab 2](./public/docs/data_tab2.jpg)

Three sub-tabs: **Character**, **Actions** and **Games**.

### Character

Name, level, origin (grouped by manual) and background, then your **traits** and **perks**. Tap an empty slot to add one (in the list, tap anywhere on an entry to pick it), tap an entry to read it, long-press it to remove it. The list icon next to the title lets you browse every perk or trait.

### Perks and traits

> **What the name colours mean:**
> - **Error colour** (not implemented, ❌ Manual): the perk or trait **can still be selected**, provided its normal selection requirements are met. It has **no automatic effects** in the app, so you must apply them yourself.
> - **Warning colour** (partial, 🟡 Partial): some effects are automated, the note under the description says which ones you must apply yourself.
> - **Default colour** (✅ Automatic): nothing to apply by hand.
>
> The perk and trait status lists in [What is NOT present](README.md#what-is-not-present) say what each one automates.

Some perks and traits have **manual activation buttons** (▶ in DATA) that handle part of their rules:

- **Rite of Passage:** rolls one combat die; confirming an effect restores one Luck, up to the character's maximum.
- **Mother Wasteland**, **Hidden & Hunted: Supply Caches** and **Trying to Make a Difference: Non-Violence:** take one Luck when you confirm.
- **Vault Kid: Experiment:** gives back one Luck, up to the maximum.
- **Mysterious Stranger:** opens its special skill roller and spends one Luck only when the first roll is made, not merely when the popup opens.

**These buttons do not enforce scene limits or replace GM decisions.** For example, it is still up to you to use Rite of Passage only when its once-per-scene conditions are met.

### Actions

The minor and major actions of the rules. Those that need a test have a ▶ that opens the D20 roller.

### Games

- **Gambling rolls:** games of chance with the tabletop rules (Royal Flush, New Vegas), and a homebrew version. With the tabletop rules a plain win only returns the stake: spend AP on Double Downs to earn caps.
- **At the table:** blackjack and Caravan against the computer, for caps.
- **Holotapes:** Scav Dash and Sky Sentry, two arcade games. Best scores are kept on the device.

---

# MAP

![Map Tab](./public/docs/map_tab.jpg)

Pinch and drag to move around; zoom in to read the name of the marker in the middle. The region is chosen in **Settings → System**.

Only unlocked markers are shown. Type a location's 4-character code and press **Unlock** (the codes are in the [README](README.md#-map-unlock-codes)). A wrong code is just cleared. Long-press a marker to remove it. Markers revealed by your GM arrive on their own.

---

# Companion

The tab appears when a perk gives you a companion (Dogmeat, Robot Wrangler). Choose its type and name, track its HP, set its BODY and MIND with **Edit Stats**, and tap a skill or an attack to roll for it.

Skills, attacks, HP, Defense and resistances follow the manual's profile of its type. Melee and Guns are always Specialties for a companion, as for every creature: their rolls crit up to the skill's rank. The companion gains a BODY/MIND point at level 3 and every two levels after, and a perk at level 5 and every five levels: a dot on the tab shows when some are left to assign. Companion perks are tracked but not applied, except Soulful Eyes, which adds **Companion assists** to your CHA + Speech tests: apply the others yourself.

---

# Settings

![Settings Tab](./public/docs/settings_tab.jpg)

### Characters

Your characters, up to 50. Tap one to switch to it; **New character**, at the end of the list, creates one. Each character has buttons to **export** (download), **delete** and **import** (upload); importing on **New character** adds the file as a new character.

Below them, the **Overseer (GM) slots** open the [Overseer console](#overseer-gm-console-beta); **New Overseer** adds one (up to 20). If a save cannot be read, it is kept under **Unreadable saves**, where you can export or delete it.

### Backups and transfers

> **Your characters exist only in local browser/app storage (`localStorage`). There is no account, server backup, or automatic synchronization. Export JSON backups regularly and keep them outside the browser. Installing the PWA is not a backup.**

To back up or move a character:

1. In Settings, use the occupied slot's export/download button to save that character as JSON. Repeat for each character you want to keep.
2. On the destination browser or device, open Settings and import the JSON into the desired slot.
3. Check the imported character before deleting the original or its backup.

**Import replaces the chosen slot without a separate overwrite confirmation. Export an occupied slot before importing over it.**

Different devices, browsers, and browser profiles have separate storage. Clearing site data, deleting a character, or using **Reset Memory** can remove saved data. Do not rely on browser storage as your only copy.

### System

Language, theme, map region, weight unit (kg or lb), display effects (scan lines, flicker, glow: off, medium or high), sound effects, **Report a bug** and **RESET MEMORY** (deletes everything).

| **Fallout 3** | **New Vegas** | **Old World Blues** |
| :---: | :---: | :---: |
| ![Fallout 3 Theme](./public/docs/fallout3_theme.jpg) | ![New Vegas Theme](./public/docs/new_vegas_theme.jpg) | ![Old World Blues Theme](./public/docs/old_world_blues_theme.jpg) |
| **Dead Money** | **The Institute** | **The Kings** |
| ![Dead Money Theme](./public/docs/dead_money_theme.jpg) | ![The Institute Theme](./public/docs/the_institute_theme.jpg) | ![The Kings Theme](./public/docs/the_kings_theme.jpg) |

### Party

Create a party or join one with a code. See below.

---

# Party and Action Points (PA)

> **Partly automatic.** Dice rolls change the PA on their own:
> - **D20:** each d20 bought costs its AP (1, 2, 3) when you roll. If the pool has fewer, it stops at 0: the rest is paid by giving AP to the GM, as the rules allow. Cautious Nature gives its free re-roll when some of that AP came from the pool, Daring Nature when some went to the GM; free re-rolls left are shown under the dice.
> - **D20 with a difficulty:** the successes above the difficulty are added when the popup closes or opens the damage roll, on your own tests only (not a companion's or the Mysterious Stranger's). Without a difficulty the popup only counts successes.
> - **Only d20s bought on a test can be paid by giving AP to the GM.** Every other spend below needs the AP in the pool: a die or a button the pool cannot pay stays disabled.
> - **D6:** extra damage dice bought with AP are paid when you roll.
> - **Perk and weapon buttons in the damage popup** (Gun Fu, Suppressor, Tenderizer, Exploding Palm, Arms Breaking, Hack and Slash, Quick Hands, Disarm): the confirmation shows the AP used against the pool and takes them out. Gun Fu and Hack and Slash let you pick how many targets at once; Hack and Slash asks for the target's Defense.
> - **Perk ▶ buttons in DATA** (Dead Man Sprinting, Gun Runner, Squad Maneuvers, Field Surgeon, Quack Surgeon, Green Thumb, Light Step, Miss Fortune): spend the AP you choose (Miss Fortune offers only the extra d20s the pool can pay). Retribution, Retribution (rare), Taking One for the Team and Grim Reaper's Sprint add theirs.
>
> Everything else (a scene change, a GM decision, other spends) is changed only when you press `+` or `-`. Keep the count in step with your table yourself.

**Where to find it:** the PA box to the left of the title shows the current value. Tap it to open the PA popup.

**Without a party:** PA are stored on the character. Each character has its own value.

**With a party:**

> **Party PA tracking is experimental (beta).** It may lose data, show stale values, or fail to sync. Do not rely on it as the official record.

1. In **Settings → Party**, create a group or enter a code shared by your table.
2. The group PA is **one shared value** (0–6, +1 for every member with Inspirational): every `+`/`-` changes it for everyone, and the latest change wins. If two players press `+` at the same moment, the pool grows by 1, not 2 (they were most likely adding the same AP). Groups from earlier versions keep the value they had: until someone changes it, the app shows the old total.
3. The Settings → Party list shows every member, with whether they are **online** (a heartbeat in the last few minutes) or **offline** (with the last time the app was open).
4. Changes are saved on this device at once and sent to public Nostr relays. The popup shows whether they are **synced**, **waiting to sync**, or **offline** (the value is kept on the device and sent later).
5. **Send items (beta):** long-press an item in the inventory and tap the send button to give it (or part of a stack) to another member. The item leaves your inventory at once; if no relay can be reached it comes back. The recipient gets it as soon as their app is open, also if they were offline when it was sent. Items arrive unequipped, with their mods and custom name. Granted and unacquirable items cannot be sent.

**Limits to know about:**

- **Anyone with the code can join**, read the member list and change the group PA. Share the code only with your table.
- The relays are third-party services with no guarantee of keeping data. The app also keeps a copy on each device, so the last value comes back when that device opens the app.
- "Latest" is decided by time. The app corrects a phone clock that is wrong (it compares it with the website's server when it connects), so a wrong date or time on one phone does not break the sync. Without a network at start-up the phone clock is used as it is.
- A phone that is locked or in the background sends no heartbeat, so it can appear **offline** while its player is still at the table.
- Leaving a group or deleting a character is recorded on the relays only if the device is online; otherwise it is retried later.
- An item sent to a player who does not open the app within **30 days** is lost: the relays drop the transfer.
- A pool above 6 (Inspirational) is not seen by members on an older version of the app until they update.
- **Published data:** names, origin, level, the group PA value each member set, a heartbeat, the items sent between members and each member's full character sheet (for the Overseer console, encrypted with a key derived from the group's code) are published to the public relays above, where they can be read by anyone who has the group's code.
- Party features have not been tested on many devices or networks. Treat the group PA as a helper, not as the official record.

---

# Overseer (GM) console (beta)

Open an Overseer slot (or **New Overseer**) in **Settings → Characters**. Tap **PA** or **GM** in the header to change the group AP and your own GM AP. The console has its own tabs:

- **PARTY:** create or join the party and see one card per player, sorted by initiative: HP, rads, Luck, Defense and damage resistance by body part. Tap a card for the player's full sheet, read-only. Sheets are read from the party, also while the players are offline.
- **MAP:** every marker of the region, faint when no player has it. Tap one to reveal it to some or all players.
- **COMBAT:** N d6 and N d20 as on the STAT tab, and a **Skill** cell for any NPC test.
  - **Arsenal:** the weapons your NPCs use, from the database (with mods: the wrench changes them) or custom (creature claws, unique guns). No quantity: a weapon is there once for each set of mods. Tap one to attack: pick an NPC preset (or none and set the target number yourself) and buy d20s with your GM AP, even without enough of them. There is no difficulty: compare the successes yourself and add the AP gained from the header. **Damage** rolls the weapon's dice: no ammo, melee may buy up to 3 dice with AP, and a ranged NPC may **let rip** once per combat (+Fire Rate dice, free Burst).
  - **NPC presets:** creatures (Body/Mind, Melee/Guns/Other) or characters (S.P.E.C.I.A.L. and skills with Tag). HP, Initiative, Defense and Luck points follow the Corebook unless you type your own. Damage resistance covers the whole body; **DR by location** sets other values for the locations you pick (humanoid, Mister Handy or Securitron). Presets and arsenal are shared by every GM slot of the device.
- **LOOT:** work in progress.
- **Settings:** the same as a player's.
