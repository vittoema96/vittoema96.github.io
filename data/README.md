# Game data sources

This folder holds everything the game data and the translations are built from. Edit files here, never the generated output in `src/data/` or `src/locales/`: those are overwritten on every build.

## Folder layout

```
data/
  sources/       authoring files (CSV and JSON)
  manifests/     build lists: which source files each build reads
```

### `sources/`

| Folder | Contents |
|---|---|
| `weapon/` | Weapons by category (`smallGuns`, `energyWeapons`, `bigGuns`, `meleeWeapons`, `throwing`, `explosives`, `bows`, `companionWeapons`) |
| `apparel/` | Armor, clothing, robot parts |
| `aid/` | Food, drinks, chems, misc aid |
| `mods/` | Weapon, armor and robot mods, one file pair per category |
| `other/` | Ammo and misc items |
| `recipes/` | Crafting recipes by station (`chemistry`, `cooking`): result, complexity, skill, perks, ingredients. IDs only, no JSON |
| `item-features/` | Effects, qualities, legendary effects (shared by items) |
| `character-features/` | Perks, traits, companion perks, `partialFeats.json` (warnings for partly automated feats) and `implants.json` (implant names, house rule) |
| `generic.json` | Shared UI labels, buttons and enum values |

Two kinds of file, with separate jobs:

- **`.csv`** holds **IDs and numbers only**: stats, weights, costs, requirements. Never put text in a CSV.
- **`.json`** holds the **text**, with an English and an Italian value for every name and description. Its keys match the IDs in the CSV beside it.

Some JSON files have no CSV (`generic.json`, `item-features/effects.json`, `item-features/qualities.json`, `character-features/partialFeats.json`, `character-features/implants.json`). They only provide text.

Weights use the halved scale (the manual's 2 lb is 1 unit). Game values were imported from the rulebooks; official errata in `docs/errata-applied.md` override the printed values.

## `manifests/data.json`

Read by `npm run build:data` (`scripts/build_data_from_csv.py`). It maps each dataset name to the CSV files that make it up, for example `"weapon"` to the eight weapon CSVs. The build validates these files and writes the runtime JSON to `src/data/`.

## `manifests/saved-ids.json`

Every ID a saved character may hold: items, mods, legendary effects, perks, companion perks and traits.

- `known`: every such ID the data has ever had. `npm run build:data` adds new ones by itself.
- `retired`: known IDs that left the data, each with what a save migration turns it into.

Validation fails when a known ID is no longer in the data and is not retired: old saves would keep a hidden item, or fail to load (perks, traits). A test (`scripts/test_item_ids_v6.mjs`) checks that every retired ID really is migrated.

## `manifests/i18n.json`

Read by `npm run build:locales` (`scripts/build_locales_from_source.py`). It has two lists:

- `csvToJsonPairs`: CSV and JSON files that belong together, such as `weapon/smallGuns.csv` with `weapon/smallGuns.json`.
- `standaloneJson`: JSON text files with no CSV, such as `generic.json`.

The build checks that every entry has both `en` and `it`, then writes `src/locales/en.json` and `src/locales/it.json`. New source files must be listed here to be included.

Translation key rules and the metadata suffixes (`_description`, `_benefit`, `_penalty`) are in `src/locales/CLAUDE.md`.

## Common tasks

**Add or change an item**
1. Edit the row in its CSV under `sources/`.
2. Add or edit the names and descriptions in the matching JSON, with the same ID.
3. Run `npm run build:data`, and `npm run build:locales` if you changed text.

**Rename or remove an ID**
1. Add a step to `src/features/character/save/migrations.ts` (and bump `SAVE_VERSION`) that renames or drops it in saves.
2. Add the old ID to `retired` in `manifests/saved-ids.json`, with what it becomes.
3. An ID that never reached a release can simply be deleted from `known` instead.

**Add or change a perk or trait**
1. Add the row to `character-features/perks.csv` or `traits.csv`, and the text to the matching JSON.
2. If it has mechanics, add its implementation in `src/features/character/feats/`.

**Mark a perk or trait as partly automated**
Add `"<id>Partial": { "en": "...", "it": "..." }` to `character-features/partialFeats.json`. The app shows the note and a warning-colored title.

Running `npm run dev` or `npm run build` also runs both builds first.
