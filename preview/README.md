# GemCheck local preview

Renders the real panel code (`src/*.js`, served live from disk) on a fake
poe.ninja page in any normal browser, using recorded Covens data from
`tests/fixtures/covens/`. No extension install, no login, no network.

## Run

    python scripts/preview_server.py        # optional: port arg, default 8787

or start the `gemcheck-preview` configuration from `.claude/launch.json`.
Reload the page after editing `src/` — nothing is cached.

## URLs (any league slug works; data always comes from the Covens fixtures)

| Tab | URL |
|---|---|
| Gems (Divine Font) | http://127.0.0.1:8787/poe1/economy/covens/skill-gems |
| Gems (from the Currency page; Catalysts is a tab click away) | http://127.0.0.1:8787/poe1/economy/covens/currency |
| Essences | http://127.0.0.1:8787/poe1/economy/covens/essences |
| Delirium Orbs | http://127.0.0.1:8787/poe1/economy/covens/delirium-orbs |
| Fossils | http://127.0.0.1:8787/poe1/economy/covens/fossils |
| Astrolabes | http://127.0.0.1:8787/poe1/economy/covens/astrolabes |
| Forbidden Jewels | http://127.0.0.1:8787/poe1/economy/covens/forbidden-jewels |
| Bosses | http://127.0.0.1:8787/poe1/economy/covens/fragments (or `/invitations`) |

## How it works

- The page loads `preview/shim.js`, then `src/interceptor.js`,
  `src/gen/gems.js`, `src/data.js`, `src/loader.js`, `src/ui/format.js`,
  `src/ui/prefs.js`, `src/ui/styles.js`, `src/ui/html.js`,
  `src/ui/tabs/gems.js`, `src/ui/tabs/harvest.js`, `src/ui/tabs/fjewels.js`,
  `src/ui/tabs/bosses.js`, `src/ui/registry.js`, `src/ui/panel.js`,
  `src/content.js` — the manifest
  order (`tests/file-lists.test.js` checks it).
- `shim.js` rewrites `fetch('https://poe.ninja/...')` to same-origin `/...` and
  stubs `chrome.storage.local` (localStorage, keys prefixed `gc-preview:`) and
  `chrome.runtime`.
- API routes: `/poe1/api/economy/stash/current/item/overview?type=X` →
  `stash_X.json`; `/poe1/api/economy/exchange/current/overview?type=X` →
  `exchange_X.json`; `/poe1/api/data/index-state` → `index-state.json`.
  Unknown types and legacy `/api/data/*overview` return `{"lines":[]}`.
- Differences from the real extension: everything runs in one JS world (no
  isolated content-script world), and poe.ninja's own page never fetches, so
  the interceptor fallback path is not exercised.
