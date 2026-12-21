# Changelog

## [Unreleased]

### Changed
- **Currency page opens on Gems** — it used to open on Catalysts. Catalysts is still one click away in the tab bar
- **Bosses tab** — a Normal / Uber switch on top, then one compact table, one row per boss: entry cost and profit per kill for the chosen version, most profitable first, the best one highlighted. Click a column header to sort; click a boss to open its drops (one at a time)
- **Astrolabes tab hidden** — astrolabe swap chances are unknown (the maths used a uniform guess), so the tab is gone and the Astrolabes page shows no panel for now
- **Forbidden tab** — now shows what an unidentified Flame or Flesh is worth, as two rows: "From a normal boss" and "From an Uber boss". The 7 passives once called "not obtainable" (Nine Lives, Unleashed Potential and others) do drop, but only from Uber Exarch (Flame) or Uber Eater (Flesh). The typical value (median) comes first, then the average, cheapest and priciest. Every passive is treated as equally likely, so these are estimates. Reliquarian passives are left out
- **Bosses: Forbidden Flame/Flesh drops** are priced from that estimate: the normal-pool average for normal kills and the full-pool average for Uber kills, instead of poe.ninja's mixed catch-all line. They are marked "est."
- **Bosses** — the drop details note that prices are for identified items; unidentified ones often sell for more

### Fixed
- **Boss drop prices** — uniques were priced from whichever poe.ninja line came first, which could be a 5- or 6-link copy (e.g. Voidforge 6L at 1388c instead of 1176c). Now the plain line is used (no links, no variant; the most listed one if there are several, else the cheapest). The old "unidentified price" guess, which wasn't one, is removed

### Internal
- **UI split, step 2** — the rest of `src/content.js` moved into `src/ui/`: shared markup helpers (`html.js`, `GC.html`), one file per tab with its HTML builders and registry entry (`tabs/gems.js`, `tabs/harvest.js`, `tabs/fjewels.js`, `tabs/bosses.js`, registering into `GC.tabs` / `GC.tabHtml`), the tab registry and `tabFromUrl` (`registry.js`, `GC.registry`) and the panel (`panel.js`, `GC.panel`). `content.js` is now only the entry: SPA navigation and the initial load. The manifest order is the dependency order. The `__GC_TEST__` hook is gone: tests read the registry and builders from `GC`. No behaviour change
- **UI split, step 1** — the pure formatters, the preferences store and the panel CSS moved out of `src/content.js` into `src/ui/format.js`, `src/ui/prefs.js` and `src/ui/styles.js`. No bundler: they are loaded as content scripts before `content.js` and share one namespace object, `GC` (`GC.format`, `GC.prefs`, `GC.styles`), instead of new globals. Tests load the content scripts in manifest order and read `GC.*`; a new test keeps `scripts/pack.py` and the preview server in step with the manifest. No behaviour change
- **Generated gem data in its own file** — `GEM_COLORS` and `TRANSFIG_GEMS` moved from `src/data.js` to the fully generated `src/gen/gems.js` (loaded first). `scripts/update_gems.py` rewrites that file whole instead of splicing blocks into `data.js`, and `--check` also fails on hand edits. The unused `data/gem_colors*.json` copies are gone

## [1.3.0] – 2026-12-21

### Fixed
- **Harvest swap maths** — an item can no longer swap into itself, so it is excluded from its own outcomes; the worth-swapping verdict is now per item (▼ when its swap EV minus lifeforce cost beats its price), and hovering an item shows the expected gain
- **Divine Font colour roll** — modelled as the best of 3 distinct gems (drawn without replacement)
- **Refresh** now refreshes all prices for the league, not just the active tab
- **League names** — exact league names are taken from poe.ninja instead of being guessed from the URL
- **In-site navigation** — the panel follows poe.ninja's client-side navigation (league and category switches); if tabs are switched quickly, the latest load wins
- **Bosses** — drops and entry items without a price or drop rate are marked "not counted" instead of silently counting as 0
- **Forbidden Jewels** — averages show how many variants were priced out of the total
- **Delirium Orb weights** updated for 3.30 (Skittering → Threaded; Fragmented, Abyssal and Timeless removed)

### Changed
- **Redesign** — calmer panel with one reduced colour system: five neutrals, one accent, green/red only for profit and loss, gem colours only as dots and bars; prices in plain bold figures, odds and trends in grey. Every tab now starts with the answer: best colour to roll, how many items to swap, each boss's profit per kill
- **Gems tab** — verdict line, red/green/blue compared with bars (click a colour for its top prizes, with 7-day price change), gem names open the trade search, specific-roll list shows every version with the best one starred
- **Harvest tabs** — ⇄ Swap / ✓ Keep labels with the profit of each swap, swaps listed first, swap cost in lifeforce and chaos, Delirium Orb data caveat now shown
- **Two themes** — Exalted (gold, default) and Vaal (ember), switched from the header or with T; theme, position, size, Top N and level/quality are remembered via `chrome.storage.local` (new `storage` permission, no install warning)
- **Plain-language copy** — "Avg. value" and "Profit" instead of EV, "Forbidden" tab, "Left out" with reasons, errors say what to do next; store description and README updated to match
- **Fixed in the UI** — debug output in the Forbidden empty state, "Uber Uber Elder" column title, boss profit printed with a hyphen instead of a minus sign, red ▼ marking the profitable action
- **Low-liquidity marking** — prices backed by only a few listings are flagged as unreliable
- **Keyboard shortcuts** — ←/→ switch tabs, R refreshes, Esc minimises (when the panel has focus)
- **Content scripts** now match all poe.ninja pages so in-site navigation works; the panel is still only shown on supported pages
- **Tests** — `node --test` suite (`npm test`) and a local preview server (`scripts/preview_server.py`)
- **Store screenshots and unpacked build** — `make store-shots` renders 1280×800 store images from the preview; `make unpacked` copies the extension into `.outputs/gemcheck` for Load unpacked

### Data
- **Gem pool updated** — 202 transfigured gems (39 r / 75 g / 88 b, was 197). New: Divine Blast of Radiance, Holy Hammers of Spirals, Holy Sweep of Hammerfalls, Reap of Butchery, Fireball of Radiation. Base colour table: 286 gems (marks, Battlemage's/General's Cry, Arcane Link, Mana-Infused Staff added; Dark Pact → Dark Bargain)
- **New gem source** — `scripts/update_gems.py` now builds the tables from the RePoE game-data export instead of scraping poewiki (which now serves a bot-check page and produced empty lists); manual `EXCLUDE` / `FORCE_INCLUDE` overrides for gems that are in the game files but not in the game (Chain Hook of Angling, Frost Wall of Encroachment) and vice versa (Blade Trap of Greatswords / Laceration)
- **Safer updates** — the script prints a diff, cross-checks the pool against poe.ninja (`--ninja`), refuses to write if any colour has fewer than 20 gems, and writes the `GEM_COLORS` / `TRANSFIG_GEMS` blocks in `src/data.js` (it was still targeting `content.js` and crashed); `--check` exits non-zero when `src/data.js` is out of date. `scrape_gem_colors.py` removed
- **Health check** — `check_api.py` auto-detects the current softcore challenge league from poe.ninja instead of a hard-coded league; the daily workflow also runs the gem-pool check and alerts when the pool changes
- **Docs** — corrected the Divine Font description (colour roll offers 3 different gems and you pick one; specific roll lets you choose the variant)

## [1.2.0] – 2026-05-01

### Added
- **Bosses tab** — EV calculations for 9 endgame bosses (Shaper, Elder, Maven, Sirus, Exarch, Eater, The Feared trio); normal and uber versions with entry cost, unique drop pool EV, and additional drops (Watcher's Eye, Orb of Conflict, etc.)
- **Harvest EV-negative indicator** — when swap is unprofitable (craftThresh < 0), a yellow banner explains why and all items show red ▼ instead of misleading green ▲

### Changed
- **Code split into 3 files** — `src/data.js` (static tables), `src/loader.js` (API + processing), `src/content.js` (UI); no behaviour change
- **poe.ninja API migration** — old `/api/data/itemoverview` and `/api/data/currencyoverview` endpoints retired by poe.ninja; all item data now fetched from `/poe1/api/economy/stash/current/item/overview`, currency pricing from the exchange API; requires being logged in to poe.ninja
- **Exchange icon URLs** — now correctly uses `web.poecdn.com` base for item images (fixes broken icons on Catalysts, Astrolabes, Delirium Orbs tabs)

### Fixed
- Fragment/currency prices for boss drops now sourced from exchange API
- GCP price in gems tab updated to use new exchange API
- `normalizeExchangeData` now correctly enriches icons even when the exchange API already includes item names in the lines array

## [1.1.3] – 2026-03-19

### Added
- **Astrolabes tab** — Harvest swap EV for Astrolabes (400 Primal Lifeforce per swap)
- **Forbidden Jewels tab** — average price of Forbidden Flame and Forbidden Flesh variants in divines; shows two rows: all variants and excluding 7 hidden ascendancy passives; columns: avg · σ · min · max

## [1.1.2] – 2026-03-13

### Fixed
- Manifest description trimmed to fit Chrome Web Store 132-character limit
- Store description updated to cover Harvest swap, gem filter, and GCP features
- GitHub Actions workflow pinned to Node.js 24-compatible action versions

## [1.1.1] – 2026-03-13

### Added
- **Harvest swap tabs** — Catalysts, Essences, and Delirium Orbs tabs with pool EV, craft threshold, and ▲ keep / ▼ craft indicators per item
- **Weighted EV** — Catalyst and Delirium Orb probabilities use baked-in observed drop rates from ~2000 swaps by lifewithoutpants_ (YouTube) instead of uniform distribution
- **Gem level/quality filter** — switch between lvl 1 q 0%, lvl 1 q 20%, lvl 20 q 0%, and lvl 20 q 20% for all gem pricing
- **EV methodology note** — shown in the status bar on Catalysts and Deli Orbs tabs with data credit

### Changed
- Transfigured gem pool updated for the new league: 197 total (35r / 75g / 87b), up from 166
- Header buttons and league badge unified to consistent 24px height
- Arrows (▲/▼) moved to fixed-width column so prices don't shift

### Fixed
- Minimize → restore now correctly hides gem controls when on a harvest tab
- Gem q 0% filter now matches API entries where `gemQuality` is absent (treated as 0)
- Images for Essences and Delirium Orbs now load via itemoverview CDN URLs
- Lifeforce prices below 0.1c now show two decimal places instead of rounding to 0.0c
- Essences now fetch from the exchange API matching other harvest tabs

---

## [1.0.4] – 2026-03-03

### Fixed
- **Trathan gems excluded** — gems with "of Trarthus" suffix (a separate Divine Font mechanic) are now filtered out from both the color roll pool and specific gems section; scraper also guards against picking them up from poewiki in future runs

---

## [1.0.3] – 2026-03-03

### Added
- **Collapsible sections** — click any card header to collapse/expand; chevron indicator rotates to show state
- **Resize handle** — drag the bottom-right corner to resize the panel width and height
- **`⚗ lvl 1 · q 0%` badge** — clearly shows that prices reflect raw Divine Font output (level 1, 0% quality gems); hover for explanation tooltip
- **Firefox extension** — `gemcheck_firefox.zip` release artifact with patched manifest (`background.scripts`, `data_collection_permissions`, `gecko_android` min version)
- **GitHub Actions release workflow** — manually triggered, produces both Chrome and Firefox zips as release artifacts

### Fixed
- **Scroll not working** — cards were being shrunk by flex layout and clipped; fixed with `min-height: 0` on scroll body and `flex-shrink: 0` on cards
- **Specific gems EV** — now uses highest variant price instead of average, reflecting the 3.28 mechanic where you can pick the best transfigured variant
- **innerHTML security warnings** — replaced dynamic `innerHTML` assignments with `DOMParser` + `adoptNode` approach (satisfies AMO `no-unsanitized` rule)
- **`tabs` permission removed** — `chrome.tabs.create()` does not require it; removed to satisfy Chrome Web Store review
- **League name normalisation** — HC/SSF suffix variants now correctly map to API names (e.g. `keepershc` → `Hardcore Keepers`)

### Changed
- "Best Specific Gems" section title updated to "by best variant" to reflect calculation change
- README: Chrome install section now lists all supported Chromium browsers (Brave, Opera GX, Vivaldi, Edge)
- Default Top N changed to 8

---

## [1.0.2] – 2026-02-25

### Added
- **Firefox support** — `pack_firefox.py` script patches manifest on-the-fly for Firefox compatibility
- **`make pack-firefox`** Makefile target
- **CORS proxy fallback** — web page version retries via `corsproxy.io` if direct poe.ninja requests are blocked
- **Web page version** — standalone `web/index.html` for use while awaiting store approval

### Fixed
- **Pool size** — now uses static `TRANSFIG_GEMS` length instead of API-derived count, fixing undercounted pools
- **EV formula** — corrected order-statistic formula for best-of-3 draws: `((n-i)/n)^3 - ((n-i-1)/n)^3`

---

## [1.0.1] – 2026-02-20

### Added
- Extension icon from `assets/icon.png`
- Donate button (Buy Me a Coffee) in panel footer with hover glow effect
- Specific Gems section showing all variants with probability and price per variant
- `make release` workflow (`fetch` → `update` → `pack`)
- `scripts/update_gems.py` — rewrites static gem arrays in `content.js` from fetched JSON data
- `scripts/scrape_gem_colors.py` — scrapes base and transfigured gem lists from poewiki
- SPA navigation detection (pushState / replaceState / popstate)
- Fetch interceptor (`injectInterceptor`) as fallback for poe.ninja's own API calls

### Fixed
- Page intercept timing — moved `injectInterceptor()` to top-level (before `DOMContentLoaded`) so it hooks `window.fetch` before poe.ninja's scripts run
- League names with spaces now correctly URL-encoded

---

## [1.0.0] – 2026-02-18

### Initial release
- Floating draggable panel injected into poe.ninja skill-gems pages
- **Color Roll Bingo** — top N gems per colour with hit probability and sell price
- **Best Specific Gems** — cross-colour ranking of base gems by EV, all variants shown
- Live pricing from poe.ninja public API (`/api/data/itemoverview?type=SkillGem`)
- League auto-detected from URL path
- 5-minute in-memory cache with manual Refresh
- Shadow DOM for full CSS isolation
- Top N selector (3 / 5 / 8)
- Static gem data: 273 base gems, 186 transfigured gems (from poewiki)
