# GemCheck – PoE Transfigured Gem Calculator

[![API Health](https://github.com/Lebedevsd/GemCheck/actions/workflows/api-health.yml/badge.svg)](https://github.com/Lebedevsd/GemCheck/actions/workflows/api-health.yml)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-donate-yellow?logo=buy-me-a-coffee)](https://buymeacoffee.com/lebedevsd)

A browser extension for Path of Exile. GemCheck sits on top of [poe.ninja](https://poe.ninja) and tells you which gambles are worth taking right now:

- **Divine Font** — which gem colour to roll and which gems to transfigure
- **Harvest swaps** — swap or keep, for Catalysts, Essences and Delirium Orbs
- **Forbidden Jewels** — what an unidentified Flame or Flesh is worth, from a normal or an Uber boss
- **Bosses** — whether a kill pays for its fragments

![GemCheck panel screenshot](assets/screenshot_store.png)

---

## How the Divine Font works

The Divine Font (Labyrinth) offers two ways to transfigure a gem:

- **Colour roll** — insert a normal (non-transfigured) gem. The Font offers **3 different transfigured gems** of that gem's colour, drawn at random from the colour's pool, and you pick one. GemCheck shows what the best of those 3 sells for on average.
- **Specific roll** (since 3.28) — insert a specific base gem and choose which of its transfigured versions you get. So a gem is worth its priciest version.

The current pool has **202 transfigured gems** (39 red / 75 green / 88 blue). "… of Trarthus" gems come from Mercenaries of Trarthus, not the Font, and are not part of the pool.

GemCheck works out the average value and your chances for both, from live poe.ninja prices.

---

## Features

### Divine Font (Skill Gems page)
- **Best colour to roll** — the answer first, then red, green and blue side by side.
- **Colour roll** — for each colour: the average value of a roll, the top prizes (with 7-day price change) and your chance to see each. Gem names open the trade search.
- **Specific roll** — the best gems to transfigure, with every version's price.
- **Show top** — how many gems to list (3 / 5 / 8).
- **Level and quality** — Level 1 or 20, 0% or 20% quality, to match what you sell.

### Harvest Swap (Catalysts tab / Essences / Delirium Orbs pages)
- **The answer first** — "Swap 5 of 10 — best: Abrasive Catalyst +1.2c", or "Not worth swapping anything right now".
- **⇄ Swap / ✓ Keep on every item**, with the profit of each swap after lifeforce.
- **Catalysts** and **Delirium Orbs** use real swap chances from ~2,000 recorded swaps; Dextral, Sinistral and Tainted Catalysts are left out.
- **Essences** — Deafening Essence swaps.
- **Astrolabes** are hidden for now: their swap chances aren't known yet.

### Forbidden Jewels (Forbidden Jewels page)
- **Estimated value of an unidentified jewel** in divines, for Forbidden Flame and Forbidden Flesh, assuming every passive is equally likely (the real odds aren't known).
- **Two rows**: from a normal boss, and from an Uber boss. 7 passives (Nine Lives, Unleashed Potential and others) drop only from Uber Exarch (Flame) or Uber Eater (Flesh).
- **Columns**: typical (median) first, then average, cheapest and priciest. A few very expensive passives pull the average up.

### Bosses (Fragments page)
- **Normal / Uber switch**, then one table, one row per boss — entry cost and profit per kill (the average value of the drops minus the entry cost), most profitable first; click a column to sort.
- **Click a boss** to open its drops: entry cost, each unique with its chance and price, and bonus drops.
- Uniques are priced from their plain listing, not 5- or 6-link copies. poe.ninja only prices identified items; unidentified ones often sell for more.
- Forbidden Flame and Flesh drops use the Forbidden tab's estimate (the average, higher for Uber kills), marked *est.*
- Drops without a price or a known drop rate are dimmed and left out of the average, with the reason.

### General
- **Live pricing** — pulls directly from poe.ninja's public API for the current league. Data is cached for 10 minutes; a Refresh button busts the cache.
- **League auto-detection** — reads the league from the poe.ninja URL automatically.
- **Draggable panel** — reposition and resize anywhere on screen; minimise or close when not needed.
- **Two themes** — Exalted (gold) and Vaal (ember); switch with the half-circle button or **T**. Theme, position, size and gem settings are remembered (stored locally by the browser).

> Prices are the cheapest listings on poe.ninja. Swap costs use live lifeforce prices. The cost of the base gem and of running the Lab is not subtracted.

---

## Installation

### From the Chrome Web Store *(recommended)*
[Install GemCheck on the Chrome Web Store](https://chromewebstore.google.com/detail/gemcheck-%E2%80%93-poe-transfigur/phmbbgjdehfchfeogoaboeinekkpfjpm)

### From Firefox Add-ons
[Install GemCheck on Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/gemcheck-poe-transfigured-gem/)

### From a GitHub Release — Chrome / Chromium
Works with any Chromium-based browser: **Chrome, Brave, Opera GX, Vivaldi, Edge**.

1. Go to the [Releases](../../releases) page and download `gemcheck.zip`.
2. Unzip it — you'll get a folder with `manifest.json`, `src/`, and `assets/`.
3. Open Chrome and go to `chrome://extensions`.
4. Enable **Developer mode** (top-right toggle).
5. Click **Load unpacked** and select the unzipped folder.
6. Navigate to `poe.ninja › Economy › [your league] › Skill Gems` — the panel appears automatically.

### From a GitHub Release — Firefox
1. Go to the [Releases](../../releases) page and download `gemcheck_firefox.zip`.
2. Open Firefox and go to `about:debugging` → **This Firefox**.
3. Click **Load Temporary Add-on** and select the zip directly (no need to unzip).
4. Navigate to `poe.ninja › Economy › [your league] › Skill Gems` — the panel appears automatically.

> **Note:** Temporary add-ons are removed when Firefox restarts. For a permanent install, the extension would need to be signed via [addons.mozilla.org](https://addons.mozilla.org).

---

## Usage

The panel appears automatically on the relevant poe.ninja pages.

**Divine Font (Skill Gems):**
1. Go to `poe.ninja › Economy › [your league] › Skill Gems`.
2. The top line says which colour to roll. Click a colour to see its top prizes; use **Show top** to list more or fewer gems.

**Harvest Swap (Catalysts / Essences / Deli Orbs):**
1. Go to `poe.ninja › Economy › [your league] › Essences` or `Delirium Orbs`. For Catalysts, open the panel on any supported page (the Currency page opens on Gems) and pick the **Catalysts** tab.
2. Items marked **⇄ Swap** come out ahead on average after the lifeforce cost; the profit column says by how much. Items marked **✓ Keep** are worth more as they are.

**Forbidden Jewels:**
1. Go to `poe.ninja › Economy › [your league] › Forbidden Jewels`.
2. The panel shows what an unidentified Forbidden Flame or Flesh is worth in divines — from a normal boss and from an Uber boss.

**General:**
- Click **Refresh** to fetch the latest prices.
- Drag the panel anywhere on screen; click **—** to minimise or **✕** to close (until you reload the page).
- Keys while the panel has focus: **←/→** tabs, **R** refresh, **T** theme, **Esc** minimise.

---

## Development

### Prerequisites
- Python 3 (stdlib only, no pip required)
- make (optional, all commands have Python equivalents)

### Workflow

```bash
make fetch      # dry run: download RePoE, print the gem-table diff, write nothing
make update     # regenerate src/gen/gems.js (gem colours + transfigured pool)
make check-gems # exit 1 if src/gen/gems.js is out of date with RePoE (no writes)
make check-api  # hit every poe.ninja endpoint the extension uses
make pack       # build gemcheck.zip ready for the Chrome Web Store (scripts/pack.py)
make pack-firefox # build gemcheck_firefox.zip (scripts/pack.py --firefox)
make test       # unit tests (run `npm ci` once first)
make lint       # ESLint over src/ and tests/
npm run test:update # rewrite tests/snapshots/*.html after an intended panel change
make release    # update + pack in one shot (new league? run this)
make unpacked   # copy the extension into .outputs/gemcheck for Load unpacked
make store-shots # render 1280x800 store screenshots into assets/store/ (headless Chrome)
make screenshot # generate assets/screenshot_store.png from newest PNG in root
make version    # print current version
make clean      # remove gemcheck.zip and gemcheck_firefox.zip
```

`make screenshot` auto-detects the newest `brave_*.png` or `Screenshot*.png` in the project root. To use a specific file:

```bash
make screenshot SRC=path/to/file.png
```

### Code layout

No bundler: the content scripts are classic scripts that the browser injects in
`manifest.json` order into one isolated world per frame (shared by all of
GemCheck's content scripts, invisible to poe.ninja's page).

| File | What it holds |
| --- | --- |
| `src/interceptor.js` | page (MAIN) world: copies poe.ninja's own API responses to the content script |
| `src/gen/gems.js` | generated gem tables (`GEM_COLORS`, `TRANSFIG_GEMS`) |
| `src/data.js` | hand-maintained tables (Harvest, bosses, colours) |
| `src/loader.js` | league lookup, fetch + cache, `process*` maths |
| `src/ui/format.js` | `GC.format` — pure formatters (`fmtC`, `tradeUrl`, `escHtml`, …) |
| `src/ui/prefs.js` | `GC.prefs` — panel preferences in `chrome.storage.local` |
| `src/ui/styles.js` | `GC.styles` — the panel CSS and theme names |
| `src/ui/html.js` | `GC.html` — markup helpers shared by the tabs (`icon`, `nameCell`, `colourStyle`, …) |
| `src/ui/tabs/gems.js` | Gems tab: HTML builders + registry entry (`GC.tabs.gems`) |
| `src/ui/tabs/harvest.js` | Catalysts, Essences, Delirium Orbs tabs (`GC.tabs.catalysts`, …) |
| `src/ui/tabs/fjewels.js` | Forbidden tab (`GC.tabs.fjewels`) |
| `src/ui/tabs/bosses.js` | Bosses tab (`GC.tabs.bosses`) |
| `src/ui/registry.js` | `GC.registry` — tabs in tab-bar order, `tabFromUrl` |
| `src/ui/panel.js` | `GC.panel` — the Shadow-DOM panel: build, drag/resize, prefs, tab loading |
| `src/content.js` | entry: SPA navigation and the initial `GC.panel.init()` |

`gen/gems.js`, `data.js` and `loader.js` declare plain globals. The `src/ui/`
files add none: each is an IIFE that fills keys of a single namespace
object, `(function (GC) { … GC.format = {…}; })(globalThis.GC = globalThis.GC || {})`,
and reads the keys of the files before it when it loads, so the manifest
order is the dependency order (tabs → registry → panel → entry). A tab file
puts its registry entry in `GC.tabs.<id>` and its HTML builders in
`GC.tabHtml`. Only the entry `src/content.js` touches the page when it loads.
Tests load every content script except the entry into a `vm` context in
manifest order and read `GC.*` (`tests/helpers/load.js`).
A new file goes into `manifest.json`, `scripts/pack.py` `FILES`,
`scripts/preview_server.py` `SCRIPTS` and `eslint.config.js`;
`tests/file-lists.test.js` fails if the first three disagree.

### Loading in Chrome for testing

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked** → select this folder
4. Make changes under `src/`, then click **↻** in `chrome://extensions` to reload

### Updating gem data (new league)

```bash
make release
```

`scripts/update_gems.py` downloads the [RePoE](https://repoe-fork.github.io/) gem export (~40 MB; use `--repoe FILE` for a local copy), prints a diff against `src/gen/gems.js`, cross-checks the transfigured pool against poe.ninja (`--ninja`, warnings only), then rewrites `src/gen/gems.js` (`GEM_COLORS` / `TRANSFIG_GEMS`) as a whole. That file is fully generated — don't edit it by hand (`--check` fails if it differs from the generator output); hand-maintained tables live in `src/data.js`. It refuses to write if any colour comes back with fewer than 20 gems.

RePoE mirrors the game files, so a few gems need manual curation: the `EXCLUDE` / `FORCE_INCLUDE` lists at the top of the script hold gems that are in the files but not in the game (and the other way round). Review them every league.

### Panel snapshots

`tests/render-snapshots.test.js` renders every tab from the Covens fixtures in `tests/fixtures/covens/` (no network) and compares the HTML with `tests/snapshots/*.html`. If you changed the panel on purpose, run `npm run test:update` (or `UPDATE_SNAPSHOTS=1 npm test`) and review the snapshot diff in the PR.

### CI

`.github/workflows/ci.yml` runs on every pull request and push to `main`: `npm test` + `npm run lint`, `web-ext lint` on the Firefox package, and `update_gems.py --check`. The release workflow runs the tests before packing.

### API health check

`.github/workflows/api-health.yml` runs daily: `scripts/check_api.py` checks every poe.ninja endpoint for the current softcore challenge league (auto-detected from poe.ninja's `index-state`; set `LEAGUE` to override), then `update_gems.py --check` fails if the gem pool in RePoE no longer matches `src/gen/gems.js`. Failures are sent to Telegram.

> **Note:** GitHub disables scheduled workflows after 60 days without repository activity. After a quiet period, re-enable the workflow under **Actions → API Health Check** (or push a commit).

---

## Data sources

- **Gem prices** — [poe.ninja](https://poe.ninja) stash API (`/poe1/api/economy/stash/current/item/overview?type=SkillGem`)
- **Gem colours & transfigured gem pool** — [RePoE](https://repoe-fork.github.io/gems.json) game-data export, curated in `scripts/update_gems.py`
- **Catalyst / Deli Orb / Essence prices** — poe.ninja exchange API (`/poe1/api/economy/exchange/current/overview`)
- **Forbidden Jewel prices** — poe.ninja stash API (`/poe1/api/economy/stash/current/item/overview?type=ForbiddenJewel`)
- **Catalyst & Deli Orb drop weights** — ~2000 observed swaps by [lifewithoutpants_](https://www.youtube.com/@lifewithoutpants_) (YouTube)

---

## Privacy

GemCheck collects no user data. See [PrivacyPolicy.md](PrivacyPolicy.md) for full details.

---

## Licence

[MIT](LICENSE)

