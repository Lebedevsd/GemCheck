# GemCheck — copy proposal

Scope: every user-facing string in `src/content.js`, `src/data.js`, `src/loader.js`, `manifest.json`, `docs/description.md` and the user-facing parts of `README.md`. Line numbers refer to the working tree on 2026-12-21. Sample numbers come from the local preview (Covens fixtures).

Nothing here changes the maths. It changes what we call things and where the explanation lives.

---

## 1. Voice guide

1. **Answer first.** The first thing in every card is the verdict ("Swap 5 of these", "Blue is the best colour"), not how it was worked out.
2. **Plain words, no formulas.** No `Σ`, `σ`, "EV", "pool", "weighted", "threshold", "liquidity", "API", "static", "variant". Say "on average", "possible results", "for sale", "version".
3. **PoE words are fine, stats words are not.** Chaos, div, lifeforce, transfigured, uber, Font, Harvest stay. Players know them better than we do.
4. **Every number has a unit and a sign.** `98c`, `26.5 div`, `+1.2c`, `−368c`. Profit and loss always carry `+` / `−` (real minus sign, one decimal at most). A bare percentage always says what it is a chance *of*.
5. **One line on screen, the "why" on hover.** Visible hints are one sentence. Method, data source and caveats go in the tooltip, still in plain words ("Based on ~2,000 real swaps recorded by lifewithoutpants_").
6. **Say what to do.** Verdicts are verbs: *Swap*, *Keep*, *Pick*. Errors end with the next step: "Press Refresh to try again."
7. **Honest about guesses.** When a number is shaky, say so in human terms: "only 2 for sale — price may be off", "left out: no price yet". Never hide it, never explain it with a formula.
8. **One spelling, one name per thing.** British spelling like the game (*colour*, *minimise*). Use the glossary below and nothing else.

### "EV" or something else?

**Don't show "EV". Show "Avg. value" and "Profit".**

"EV" is trader slang. Part of the audience uses it daily, the rest reads it as a stat they don't have. "Avg. value" needs no glossary, is one character longer, and can't be confused with anything in game. "Profit" (avg. value minus what you paid) is the number people actually decide on, so it gets the colour and the sign. "EV" appears once, in a tooltip, for people who search for it: "…(traders call this EV)".

---

## 2. Glossary

| Term in UI | Means | Replaces |
|---|---|---|
| **Avg. value** | What you get on average from one try, before costs | EV, pool EV, Drop EV, swap EV |
| **Profit** (`+12c` / `−3c`) | Avg. value minus what the try costs (lifeforce, fragments) | Net, Net EV, swap gain, "−EV" |
| **Swap** / **Keep** | The verdict on a Harvest item | craft, sacrifice, reroll, ▼/▲ without words |
| **Possible results** | Everything a roll or swap can give you | pool, pool size |
| **Chance** | How often one result comes up | hit probability, drop rate (as a formula input), weight |
| **Version** | One transfigured form of a gem ("of Snaking") | variant |
| **Top prizes** | The most expensive results of a colour roll | Color Roll Bingo |
| **For sale** | Number of listings on poe.ninja | listed, listing count, liquidity |
| **Left out** | Not included in the average, with the reason | not counted, excluded, uncounted |
| **Obtainable** | Forbidden Jewel passives you can actually get | "No hidden" |
| **div / c** | Divine / chaos. Always `26.5 div`, `98c` | `D`, `1.4k c` (write `1.4kc`) |
| **Lifeforce** | Written out once per card; "Vivid Lifeforce", "Primal Lifeforce" | LF, "Crystallised Lifeforce … /unit" |

---

## 3. String table

### 3.1 Panel frame (all tabs)

| Location | Current | Proposed | Why |
|---|---|---|---|
| content.js:525 | `↻ Refresh` · title `Refresh prices (R)` | keep · title `Get the latest prices (R)` | Fine as is; tooltip says what you gain. |
| content.js:526 | title `Minimise (Esc)` | `Minimise (Esc)` and, when minimised (1054), `Expand (Esc)` | Tooltip currently lies once the panel is minimised. |
| content.js:527 | title `Close` | `Close until you reload the page` | Tells people how to get it back. |
| content.js:530 | tab `⚗ Gems` | `Gems` · title `Divine Font: which gems to transfigure` | Icon repeats the logo. Tabs have no tooltips today. |
| content.js:531–534 | `Catalysts` `Essences` `Deli Orbs` `Astrolabes` | keep · title `Harvest swap: worth it or not` | Names are what players type. Tooltip gives the purpose. |
| content.js:535 | `F. Jewels` | `Forbidden` · title `Forbidden Flame / Flesh: average price` | "F. Jewels" is not a thing anyone says. |
| content.js:536 | `Bosses` | keep · title `Is the kill worth the entry cost?` | |
| content.js:539–545 | `Top [8] gems per colour` | `Show top [8]` | The setting also trims the specific-roll list, so "per colour" is wrong. |
| content.js:549–552 | `lvl 1 · q 0%` … `lvl 20 · q 20%` | `Level 1, 0% quality` … `Level 20, 20% quality` | Room for real words; no abbreviations to decode. |
| content.js:555, 936 | badge `⚗ lvl 1 · q 0%` · title `Prices for non-corrupted gems at the selected level and quality` | Remove the badge. Put the tooltip on the dropdown: `Prices are for uncorrupted gems at this level and quality.` | The badge repeats the dropdown next to it. |
| content.js:557 | `Loading…` | keep | |
| content.js:969 | `Fetching covens data…` | `Loading Covens prices…` (use the resolved league name) | "Fetching data" is our job description, and the slug is lower-case. |
| content.js:891, 970 | status title `Data: itemoverview/SkillGem · currencyoverview` | `Live prices from poe.ninja. Refreshed every 5 minutes, or press Refresh.` | Endpoint names help nobody outside the repo. Log them to the console. |
| data.js:505–513 `TAB_API_HINT` | endpoint lists | Keep for the console only | See above. |
| content.js:1040 | `Couldn’t load prices. Try again.` | `Couldn’t load prices. Press Refresh to try again.` | Names the button. |
| content.js:1041 | title = raw `err.message` + `Data: …` | One of the three messages below | Raw errors read as "the extension is broken". |
| loader.js:107 | `HTTP 503` | `poe.ninja isn’t answering right now (error 503). Try again in a minute.` | Says whose problem it is and what to do. |
| loader.js:68 | `No data from stash API. Make sure you are logged in to poe.ninja.` | `poe.ninja sent no prices. Sign in to poe.ninja, then press Refresh.` | Same instruction, no "stash API". |
| loader.js:169, 229 | `No data returned for SkillGem / covens` · `No stash data for ForbiddenJewel / covens` | `poe.ninja has no prices for this league yet.` | Internal type names and slugs. |
| content.js:787 | `No data found for this league.` | `No prices for this league yet.` | "Yet" tells new-league users it will fix itself. |
| content.js:560 | `☕ Buy me a coffee` | keep | |

### 3.2 Gems tab

| Location | Current | Proposed | Why |
|---|---|---|---|
| content.js:804 | `202 transfigured gems (static) · 731 API entries` | `202 transfigured gems · live poe.ninja prices` | "static" and "API entries" are implementation notes. |
| content.js:802 | `Gemcutter’s Prism: 2.2c · ×20 = 43.4c` | `20% quality costs about 43c (20 × Gemcutter’s Prism)` | Leads with the answer to "is quality worth it?". |
| content.js:618 | card title `Transfigured Gems` | `Colour roll` | Every card is about transfigured gems; the mode is the information. |
| content.js:619 | `EV: 97.7c · 39 gems · 7.7% each` | `Avg. value 98c · 39 gems · 7.7% chance each` | No "EV"; the bare % now says what it is. |
| content.js:592–594 (tooltip) | `The Font offers 3 different gems of this colour; you pick one. / Chance a given gem is offered: 3/39 = 7.7% / Pool: 39 transfigured gems of this colour` | `Put in any red gem. The Font shows 3 random red transfigured gems and you keep one.` / `Avg. value: what the best of your 3 offers sells for, on average (traders call this EV).` / `Each gem shows up in about 1 of 13 rolls (7.7%).` | Same facts as a story. "1 of 13" lands better than "3/39". |
| content.js:596 | `🎯 Color Roll Bingo (pick best of 3)` | `Top prizes` | "Bingo" needs explaining; "best of 3" is already in the tooltip. Also fixes Color/Colour. |
| content.js:601 | row title `Name · 12 listed · low liquidity` | `Name · 12 for sale` / `Name · only 2 for sale — price may be off` | "Low liquidity" is a finance term; the consequence is what matters. |
| content.js:610 | `No data` | `No prices yet` | |
| content.js:631 | dot title `Red` | `Red gem` | |
| content.js:663 | badge `Best` | `Specific roll` | Names the Font option, matching `Colour roll` above. |
| content.js:664 | `Best Specific Gems (all colours · by best variant)` | `Best gems to transfigure` | Verb the player performs; the brackets were sorting notes. |
| new, under 664 | — | `You choose the version, so each gem is worth its priciest one (★).` | The one sentence that explains this list. |
| content.js:653 | `×8` | `8 versions` | `×8` reads as "eight of them". |
| content.js:641 | `Name · 12 listed · low liquidity · best variant` | `Name · 12 for sale · pick this one` | |
| content.js:648 | `Best variant: X · 441c · 3 variant(s)` | `Pick X — sells for 441c (best of 3 versions)` | Instruction first; no "(s)". |

### 3.3 Harvest tabs (Catalysts, Essences, Deli Orbs, Astrolabes)

| Location | Current | Proposed | Why |
|---|---|---|---|
| content.js:811 (status) | `EV = Σ(drop rate × price) · probabilities from ~2000 swaps by lifewithoutpants_ (YT)` + pool line | `Swap chances from ~2,000 real swaps recorded by lifewithoutpants_ (YouTube)` | The formula is the single most technical string in the product. The pool line is already in the card. |
| content.js:813, 819 | `Catalysts — Harvest swap EV` · `Essences — Harvest swap EV` | `Harvest swaps · live poe.ninja prices` | Tab name is already highlighted above it. |
| data.js:195 `weightsNote` | `Swap rates observed before 3.29 (Threaded = old Skittering)` — never shown | Show on Deli Orbs: `Swap chances were measured before 3.29 — treat as a rough guide.` | A real caveat that currently reaches nobody. |
| data.js:190 | card badge `Deli Orbs` | `Delirium Orbs` (tab stays `Deli Orbs`) | Space is tight in the tab bar, not in the card. |
| content.js:745 | `Harvest Swap` | keep | |
| content.js:746, 770, 734 | `EV: 2.3c · Best swap: +1.2c` | `Avg. value 2.3c · Best swap +1.2c profit` | |
| same, nothing worth swapping | `EV: 5.0c · Best swap: −13.8c` | `Avg. value 5.0c · No swap pays off` | "Best swap: −13.8c" reads like a recommendation. |
| content.js:733 | `Net:` (older data shape) | `Profit:` | |
| content.js:721–725 (legend) | `How it works: spend 30 LF (1.1c) to swap an item for a different random one from the pool. ▼ swap when the expected result minus the lifeforce cost beats the item's price, otherwise ▲ keep. Hover a row for its swap EV.` | `A swap costs 30 lifeforce (1.1c) and gives you a different random catalyst. ▼ Swap = you come out ahead on average. ▲ Keep = it’s worth more as it is.` | Two short definitions instead of a rule to parse. Uses the item's own name. |
| content.js:751 | `10 items in pool · Vivid Crystallised Lifeforce: 0.04c/unit` | `10 possible results · Vivid Lifeforce 0.04c each` | |
| content.js:775 | `20 essences in pool · Primal LF: 0.04c/unit` | `20 possible results · Primal Lifeforce 0.04c each` | Same sentence on every Harvest tab. |
| content.js:752 | `⚠ Showing stash prices (exchange API unavailable)` | `⚠ Currency Exchange prices are unavailable — using player listings instead.` | Uses the in-game name for the exchange. |
| content.js:689 | `Swap 5 items marked ▼ (best: Abrasive Catalyst +1.2c)` | `Swap the 5 marked ▼ · best: Abrasive Catalyst, +1.2c each` | |
| content.js:682 | `Swap is −EV for every item — keep all` | `Nothing is worth swapping right now — keep everything.` | |
| content.js:697 | `⚠ No observed rate for: X (excluded)` | `⚠ Left out, no swap data yet: X` | |
| content.js:698 | `Not on exchange this league: X` | `No price this league: X` | |
| content.js:706–708 (row tooltip) | `Abrasive Catalyst · 0.3c · swap EV +1.2c → swap` | `Swap it: +1.2c on average, after lifeforce.` / `Keep it: swapping loses 3.4c on average.` | A sentence, with the reason built in. |
| content.js:713 | bare `14.6%` | same number · title `Chance to get this from a swap` | The only unexplained column in the product. |
| content.js:768–769 | badge `Deafening` + `Essences` | badge `Deafening Essences`, no second label | |
| content.js:738, 761, 1029 | `No Catalysts data found for this league.` · `No essence data found for this league.` · `Catalysts data is not available for this league.` | `No Catalysts prices for this league yet.` (one string, all three places) | Three wordings for one situation. |

### 3.4 Forbidden tab

| Location | Current | Proposed | Why |
|---|---|---|---|
| content.js:383 (status) | `Forbidden Jewels — avg price in divines` | `Average price per passive · live poe.ninja prices` | |
| content.js:329 | `No Forbidden Jewel data found.` + `flame.all=null flesh.all=null` | `No Forbidden Jewel prices for this league yet.` | Debug output is shown to users today. |
| content.js:334–338 (legend, 5 paragraphs) | `Prices per passive variant from poe.ninja, expressed in divines (D). … avg = arithmetic mean · σ = standard deviation (spread) · min / max = … (priced/total) = …` | `What a Forbidden Flame or Flesh sells for, averaged over every passive it can roll. Prices in divines.` | The legend is longer than the data. Everything else moves to tooltips on the cells it describes. |
| content.js:363 | `avg: 26.47 D` | `Average 26.5 div` | Players write "div". Two decimals is false precision on a 0.06–768 range. |
| content.js:369–372 (columns) | `avg` `σ` `min` `max` | `Average` `Spread` `Cheapest` `Priciest` | |
| new, title on `Spread` | — | `How far prices usually sit from the average. A big spread means a few very expensive passives pull the average up.` | Keeps σ for those who want it, in words. |
| content.js:375 | `All (165/165)` | `All passives` | The count is noise when complete. |
| content.js:376 | `No hidden (158/158)` | `Obtainable only` · title `Leaves out 7 passives you can’t get in game.` | "Hidden" from whom? |
| content.js:353 | `(158/165)` | Only when incomplete: `158 of 165 priced` | |

### 3.5 Bosses tab

| Location | Current | Proposed | Why |
|---|---|---|---|
| content.js:503 (status) | `Boss EV — drop rates from poewiki · live poe.ninja prices` | `Drop rates from poewiki · live poe.ninja prices` | |
| content.js:388–393 (legend, 4 paragraphs) | `Expected value per boss fight using baked-in drop rates … Drop EV = Σ(rate × price) for the guaranteed unique pool. Net EV = Drop EV − entry fragment cost. … † are independent additional drops … Dimmed items (? rate or no price) are shown but not counted in EV.` | `What one kill pays on average, and what’s left after the entry cost.` | One line. The † and "dimmed" rules move to tooltips on the rows they apply to. |
| content.js:422–423 | `EV: 292c · Net: -367.7c` | `Avg. value 292c · Profit −368c` | Same two terms as Harvest. Real minus sign, no decimals above 100c. |
| content.js:461–462, data.js:251 | columns `Uber Elder` / `Uber Uber Elder` | card `Uber Elder`, columns `Normal` / `Uber` | "Uber Uber Elder" looks like a bug. |
| content.js:472 | `Entry` | `Entry cost` | |
| content.js:399 | `— free` | `Free` | |
| content.js:408 | `×4 frags` | `4 fragments` (tooltip keeps the list) | |
| content.js:419 | `No data` | `No prices yet` | |
| content.js:477 | `Drops` | `Unique drop · one per kill` | Says in four words what "guaranteed unique pool" meant. |
| content.js:484 | `Additional drops` `both versions` | `Bonus drops` `normal and uber` | |
| content.js:434 | `Cosmic Reliquary Key †` | Drop the dagger; row title `Bonus drop — rolled separately from the unique.` | A footnote mark needs a footnote. A tooltip doesn't. |
| content.js:426 | rate `?` | `?` · title `Drop rate unknown` | |
| content.js:445 | title `Not counted in EV (unknown drop rate)` / `(no price)` | `Left out of the average — drop rate unknown.` / `Left out of the average — no price on poe.ninja.` | |
| content.js:450 | price cell `not counted` | `no price` | The cell is a price cell; say what's wrong with the price. |
| content.js:456–457 | `Not counted in EV: Cosmic Reliquary Key (no price)` | `Left out: Cosmic Reliquary Key (no price)` | |

### 3.6 README.md (user-facing sections)

| Location | Current | Proposed | Why |
|---|---|---|---|
| README:6–10 | `…helps you make profitable decisions at several endgame crafting mechanics…` + 3 bullets | `GemCheck sits on top of poe.ninja and tells you which gambles are worth taking right now:` · `Divine Font — which gem colour to roll and which gems to transfigure` · `Harvest swaps — swap or keep, for Catalysts, Essences, Delirium Orbs and Astrolabes` · `Forbidden Jewels — what a Flame or Flesh sells for on average` · `Bosses — whether a kill pays for its fragments` | Bosses are missing today. |
| README:20 | `The EV of a colour roll is therefore the expected value of the *best of 3*.` | `GemCheck shows what the best of those 3 sells for on average.` | |
| README:21 | `The EV is simply the price of the best variant.` | `So a gem is worth its priciest version.` | |
| README:25 | `GemCheck calculates the **expected value (EV)** and **hit probabilities** for both modes…` | `GemCheck works out the average value and your chances for both, from live poe.ninja prices.` | |
| README:32 | `**Color Roll Bingo** — … pool EV, hit probability per gem…` | `**Colour roll** — for each colour: the average value of a roll, the top prizes and your chance to see each.` | |
| README:33 | `…sorted by EV, with every variant's probability and sell price listed.` | `**Specific roll** — the best gems to transfigure, with every version's price.` | Also outdated: there is no probability since 3.28. |
| README:38–41 | `weighted EV with observed drop probabilities` | `uses real swap chances from ~2,000 recorded swaps` | |
| README:42, 96 | `▲ keep / ▼ craft indicators — … worth sacrificing` · `worth sacrificing for a reroll` | `▼ Swap / ▲ Keep on every item` | "Craft", "sacrifice" and "reroll" are three more names for swap. |
| README:47, 100 | `avg · σ (standard deviation) · min · max` | `average, spread, cheapest, priciest` | |
| README:54 | `Prices shown are raw sell prices… Base gem cost and lab fees are not deducted.` | `Prices are the cheapest listings on poe.ninja. The cost of the base gem and of running the Lab is not subtracted.` | |

### 3.7 manifest.json

| Location | Current | Proposed | Why |
|---|---|---|---|
| manifest.json `name` | `GemCheck – PoE Transfigured Gem Calculator` | keep | It carries the search keywords; renaming costs store ranking. |
| manifest.json `description` | `Transfigured gem EV for the Labyrinth Divine Font + Harvest swap EV for Catalysts, Essences, and Delirium Orbs. poe.ninja pricing.` | `See which Path of Exile gambles pay off: Divine Font gems, Harvest swaps and boss kills, with live poe.ninja prices.` (116 chars) | Two "EV"s in the first thing a stranger reads. |
| manifest.json `default_title` | `GemCheck` | keep | |

---

## 4. Store listing (`docs/description.md`)

**Short description** (116 of 132 characters)

```
See which Path of Exile gambles pay off: Divine Font gems, Harvest swaps and boss kills, with live poe.ninja prices.
```

**Detailed description**

```
GemCheck adds a small panel to poe.ninja that answers one question:
is this gamble worth it right now?

It uses the live prices of the league you are looking at. No setup.

─── WHAT IT TELLS YOU ───────────────────────────────────────────────

  DIVINE FONT (Skill Gems page)

  • Which colour to roll. Put a normal gem in the Font and it shows you
    3 random transfigured gems of that colour; you keep one. GemCheck
    shows what that is worth on average for red, green and blue, plus
    the top prizes and your chance to see each.

  • Which gem to transfigure. Put in a specific gem and you choose the
    version you get. GemCheck ranks the gems by their priciest version.

  • Pick the gem level and quality you actually sell at, and see what
    20% quality would cost you in Gemcutter's Prisms.

  HARVEST SWAPS (Currency, Essences, Delirium Orbs, Astrolabes pages)

  • Swap or keep, for every item. A swap costs lifeforce and gives you
    a different random item of the same kind. GemCheck marks the ones
    where you come out ahead on average, and by how much.

  • Catalyst and Delirium Orb chances come from about 2,000 real swaps
    recorded by lifewithoutpants_ on YouTube.

  FORBIDDEN JEWELS (Forbidden Jewels page)

  • What a Forbidden Flame or Forbidden Flesh sells for on average,
    with the cheapest and priciest passive, in divines.

  BOSSES (Fragments page)

  • What a kill pays on average for each pinnacle boss, normal and
    uber, and what is left after paying for the fragments.

─── HOW TO USE IT ───────────────────────────────────────────────────

Open poe.ninja › Economy › your league, then Skill Gems, Currency,
Essences, Delirium Orbs, Astrolabes, Forbidden Jewels or Fragments.
The panel appears on its own. Drag it, resize it, minimise it.
Press Refresh for the latest prices.

─── GOOD TO KNOW ────────────────────────────────────────────────────

  • Averages are averages. One roll can be much better or much worse.
  • Prices are the cheapest listings on poe.ninja. The cost of the
    base gem and of running the Lab is not subtracted.
  • Items with very few listings are dimmed: their price may be off.
  • Delirium Orb swap chances were measured before 3.29, so treat
    them as a rough guide.
  • The Font can give 202 transfigured gems (39 red, 75 green, 88 blue).
  • GemCheck only runs on poe.ninja. It collects nothing and sends
    nothing anywhere.
```

---

## 5. Where wording alone won't fix it

1. **Gems: add a verdict line above the three colour cards.** `Best colour right now: Blue — avg. value 115c (Green 101c, Red 98c)`. Today the answer to the tab's main question is spread over three card headers.
2. **Harvest: the colours argue with the words.** ▼ in red marks the *profitable* action and ▲ in green marks "do nothing". Replace the arrows with a text chip per row — `Swap +1.2c` (accent) or `Keep` (muted) — show the profit as a column instead of a tooltip, and list the swaps first. Then the legend paragraph can go entirely.
3. **Replace always-on legends with a `?` button.** Forbidden and Bosses open with 4–5 paragraphs before any number. Keep the one-line hint from section 3 and put "How is this worked out?" behind a `?` in the card header. This is also the right home for the formulas, for those who want them.
4. **Forbidden: swap σ for the typical price.** An average of 26 div next to a range of 0.06–768 div tells a player nothing, and neither does "spread 78 div". Show `Typical (median)` beside `Average`, and list the three priciest passives by name — that is what people open the tab for.
5. **Bosses: put the verdict in the card header and sort by it.** `The Shaper · Normal +40c · Uber −368c per kill`, most profitable boss first, so the tab reads as a ranking when collapsed. While there: format profit with the signed formatter (it currently prints `-367.7c`), and drop the `⚗ lvl 1 · q 0%` badge on Gems, which repeats the dropdown beside it.
