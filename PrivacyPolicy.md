# Privacy Policy – GemCheck

**Last updated: 21 December 2026**

## Overview

GemCheck is a free, open-source browser extension (Chrome and Firefox) for Path
of Exile players. It adds a small panel to poe.ninja that shows whether a gamble
pays off (Divine Font gems, Harvest swaps, boss kills and similar) using the
live prices of the league the user is viewing.

## Data Collection

**GemCheck does not collect, transmit, sell or share any personal or user data.**

There are no user accounts, no analytics, no tracking pixels and no third-party
services of any kind built into this extension. Everything the extension
calculates is calculated locally in the browser.

## What the Extension Accesses

| Data | Purpose | Stored? | Sent anywhere? |
|------|---------|---------|----------------|
| Current poe.ninja page URL | Know which league and page (Skill Gems, Currency, Essences, etc.) is open | No | No |
| poe.ninja price data | Show prices and results in the panel | In memory only (about 10 minutes), gone when the page is closed or reloaded | No |
| Panel settings chosen by the user | Remember theme, panel position and size, number of rows, gem level/quality | Yes, in the extension's local storage (`storage.local`) on the user's device | No |

The extension runs only on `https://poe.ninja/*`, the site the user is already
viewing.

## Network Requests

GemCheck requests data only from poe.ninja itself, the same site and the same
kind of requests poe.ninja's own pages make:

- `poe.ninja/poe1/api/economy/stash/current/item/overview` and
  `poe.ninja/poe1/api/economy/exchange/current/overview` — current prices for
  the league being viewed.
- `poe.ninja/poe1/api/data/index-state` — the list of current leagues, used to
  match the page URL to a league name.

Because these requests go to the same site, the browser includes the user's
existing poe.ninja cookies with them, exactly as it does for poe.ninja's own
page. GemCheck never reads, stores or forwards those cookies.

A small script on the poe.ninja page wraps the page's `fetch` and history
(`pushState` / `replaceState`) functions. It copies poe.ninja's own skill-gem and
currency-exchange price responses, and the new page URL after in-site
navigation, and passes them to the extension on the same page with
`window.postMessage` (restricted to poe.ninja's own origin). This lets the panel
reuse data the page has already loaded. Nothing in the page's requests or
responses is changed, and this data is handled the same way as above: used in
memory, never sent anywhere.

Item icons shown in the panel use the icon URLs that come with poe.ninja's own
price data, normally Grinding Gear Games' image server `web.poecdn.com`, the same
images poe.ninja's page shows.

No data is ever sent to any server owned or operated by GemCheck or its author.

## Local Storage

GemCheck uses the extension storage area `storage.local` (`chrome.storage.local`
in Chrome, `browser.storage.local` in Firefox) only to remember the panel
settings listed above, so the panel looks the same on the next visit. These settings stay on the
user's device, are not synced and are not sent anywhere. Removing the extension
deletes them.

GemCheck does not write to poe.ninja's `localStorage`, `sessionStorage`,
`IndexedDB` or cookies. The only thing it reads from the page's `localStorage` is
its own optional `gemcheckDebug` flag, a developer switch that turns on extra
console logging; it is never set by the extension.

## Permissions

- **`storage`** — to keep the panel settings described above.
- **Access to `https://poe.ninja/*`** — to show the panel on poe.ninja and to
  read prices from poe.ninja's own API.

Clicking the extension icon opens `https://poe.ninja` in a new tab. This needs no
extra permission, and no tab data or browsing history is read.

In Firefox the extension also declares, in its manifest, that it collects no
data (`data_collection_permissions: none`).

## Links to Other Sites

The panel contains plain links that open in a new tab only when the user clicks
them:

- item names link to the official Path of Exile trade site
  (`pathofexile.com/trade`) or to the item's page on poe.ninja;
- an optional **"Buy me a coffee"** link to
  [buymeacoffee.com](https://buymeacoffee.com).

GemCheck sends no data to these sites. Their own privacy policies apply if you
choose to visit them.

## Third Parties

GemCheck does not share any data with third parties. It has no advertising
networks, analytics services or remotely loaded code.

## Children's Privacy

GemCheck does not knowingly collect any information from anyone, including minors.

## Changes to This Policy

If this policy changes it will be updated in this file with a revised
"Last updated" date.

## Contact

For questions or concerns, open an issue on the
[GitHub repository](https://github.com/Lebedevsd/GemCheck/issues).
