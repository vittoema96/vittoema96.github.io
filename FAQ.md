# FAQ

Short answers to common questions. The full explanations are in the [guide](GUIDE.md).

### Characters and saves

**How do I download (back up) a character?**
Settings → Characters → the download button of its slot. You get a JSON file: keep it outside the browser. See [Backups and transfers](GUIDE.md#backups-and-transfers).

**How do I move a character to another phone or browser?**
Export it on the old device, then on the new one use the upload button of **New character** in Settings → Characters. Importing on an existing character replaces it without asking.

**My characters disappeared!**
Saves live only in the browser: clearing site data, using another browser or profile, or **Reset Memory** removes them. Import your last backup. A save the app could not read is never deleted: look for it under **Unreadable saves** in Settings → Characters.

**Can I use the same character on two devices at once?**
No: there is no account or cloud sync. Export and import it when you change device.

### Inventory

**How do I add a mod to a weapon or armor?**
INV → tap the item → the **wrench** button → choose a mod for each slot. Tick the caps box of a slot to pay for that mod. Mods chosen while adding a new item are free.

**How do I pay with NCR dollars, Legion denarii or pre-war money?**
Trades and mods are always paid in caps. Pay the other currencies by hand: tap HP/Caps/Weight in the header and lower the amount, for example `-20`. The **Total** shows everything in caps, with exchange rates you can change.

**How do I add an item that is not in the lists?**
INV → `+` → **Custom**. Its stats are yours: the app does not check them against the rulebook.

**How do I use a stimpak or other aid?**
Aid items cannot be consumed yet: change HP, rads or Luck by hand from the header.

**How do I choose the arms and armor of a robot?**
The Assaultron, Protectron, Robobrain and Mr Handy choose their arms as traits, in DATA → Character. Plating, armor and modules go on the body parts in INV → Apparel, with the **wrench**. See [Modifying weapons and armor](GUIDE.md#modifying-weapons-and-armor).

### Rules

**I picked a perk and nothing changed. Why?**
Many perks and traits have no automatic effects yet: their name is shown in the error colour (or the warning colour when only some effects work). Apply them yourself. See [Perks and traits](GUIDE.md#perks-and-traits).

**A calculation is wrong.**
First check the [house rules](README.md#house-rules-and-rulebook-interpretations): some values are chosen on purpose. Otherwise [open a bug report](https://github.com/vittoema96/vittoema96.github.io/issues/new?template=bug_report.yml).

**When will you implement X?**
There are no dates: this is a fan project made in free time. Check [What is NOT present](README.md#what-is-not-present), then [request it](https://github.com/vittoema96/vittoema96.github.io/issues/new?template=rule_request.yml) if it is not there.

### Party

**An item I sent (or a map marker from the GM) never arrived. Why?**
They wait on the relays for **30 days**: if the other player does not open the app in time, they are lost.

**Our party PA or member list was reset after some time. Why?**
The app sets no expiry on them, but the public relays are third-party services and may delete old data. Each device keeps its last value and sends it again when the app is opened.

**Can strangers see our party?**
Anyone with the party code can join it and read what it publishes, including the character sheets (encrypted with the code). Share the code only with your table. See [Limits to know about](GUIDE.md#party-and-action-points-pa).

### App

**Does it work offline?**
Yes, after you open it once online and let it finish downloading. Installing it (Add to Home Screen) is recommended.

**How do I update the app?**
When a new version is ready, the message **New version available!** appears: press **Update**. The app checks once an hour.

**The map code does not work.**
Codes have 4 characters; a wrong one is just cleared. The codes are in the [README](README.md#-map-unlock-codes) (spoilers).

**How do I get a companion?**
Take a perk that gives one (Dogmeat, Robot Wrangler): the Companion tab appears. Its perks are tracked but not applied, except Soulful Eyes: apply the others yourself. Like every creature, a companion grows only in BODY and MIND (not in skills), and its Melee and Guns always count as Specialties.
