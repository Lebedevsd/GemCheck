'use strict';
// Panel HTML snapshots: Covens fixtures → the tab registry (GC.registry,
// tab.load → tab.render), as loadTab() runs it (see tests/helpers/render.js).
// They pin the exact markup so restructuring the UI files can prove the
// panel is unchanged. Intended changes: `npm run test:update`, review the diff.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('./helpers/render');
const { matchSnapshot } = require('./helpers/snapshot');
const { plain } = require('./helpers/load');

const cases = {
  // Gems: default prefs (top 8, level 1 / 0%), best colour selected.
  'gems-default': () => R.gemsHtml(),
  // Another colour picked, top 3, level 20 / 20% prices.
  'gems-blue-top3-lv20q20': () => R.gemsHtml({ selected: 'b', topN: 3, lq: { level: 20, quality: 20 } }),
  // SSF league: no trade site, name links fall back to poe.ninja.
  'gems-ssf-links': () => R.gemsHtml({ selected: 'r', topN: 5, lq: { level: 1, quality: 20 },
    ctx: { leagueName: 'SSF Covens', slug: 'covensssf' } }),
  'catalysts': () => R.harvestHtml('catalysts'),
  'delirium': () => R.harvestHtml('delirium'),
  'essences': () => R.essencesHtml(),
  'fjewels': () => R.fjewelsHtml(),
  'bosses-default': () => R.bossesHtml(),
  'bosses-name-asc': () => R.bossesHtml({ sort: 'name', dir: 1, open: null }),
  'bosses-uber-asc-open-maven': () => R.bossesHtml({ mode: 'uber', sort: 'profit', dir: 1, open: 'maven' }),
  'bosses-entry-desc': () => R.bossesHtml({ mode: 'normal', sort: 'entry', dir: -1, open: null }),
};

for (const [name, build] of Object.entries(cases)) {
  test(`render snapshot: ${name}`, async () => matchSnapshot(name, await build()));
}

// Guards so a snapshot cannot silently pin an empty or error panel.
test('snapshot inputs are real data, not empty states', async () => {
  for (const html of [await R.gemsHtml(), await R.harvestHtml('catalysts'), await R.harvestHtml('delirium'),
    await R.essencesHtml(), await R.fjewelsHtml(), await R.bossesHtml()]) {
    assert.doesNotMatch(html, /class="empty"/);
  }
  const open = await R.bossesHtml({ mode: 'normal', sort: 'profit', dir: -1, open: 'maven' });
  assert.match(open, /<div class="bitem open">/);
  assert.equal((open.match(/<div class="bitem open">/g) || []).length, 1);
  assert.match(await R.gemsHtml({ selected: 'b' }), /class="crow sel" data-color="b"/);
});

// ─── Synthetic states ───────────────────────────────────────────────────────
// The Covens fixtures have no thin-market or empty panels, so these cases take
// a real processGems / processHarvest result, alter a deep copy and render it
// with the tab's own render. Each also asserts the markup it is there for.

const bestColour = results => Object.values(results.colorStats).filter(Boolean)
  .sort((a, b) => b.poolEv - a.poolEv)[0].color;

test('render snapshot: gems-low-liquidity', async () => {
  const { tab, view, env } = await R.tabInput('gems');
  const r = plain(view.results);
  const bingo = r.colorStats[bestColour(r)].bingo;
  Object.assign(bingo[1], { lowLiquidity: true, listingCount: 2 });
  Object.assign(bingo[2], { lowLiquidity: true, listingCount: 0 });
  const [p0, p1] = r.gemPicks;
  const low = p0.variants.find(v => !v.best);
  Object.assign(low, { lowLiquidity: true, listingCount: 3, sellPrice: low.sellPrice || 1 });
  p0.variants.push({ ...p0.variants[0], name: p0.baseName + ' of Nothing', sellPrice: 0, best: false, lowLiquidity: false });
  p1.ev = 0;
  for (const v of p1.variants) Object.assign(v, { sellPrice: 0, best: false });
  const html = tab.render({ ...view, results: r }, { selected: null }, env).html;
  assert.match(html, /<div class="grow dim">/);
  assert.match(html, /<span class="liq" title="Few listings[^"]*">only 2 for sale<\/span>/);
  assert.match(html, /hardly any for sale/);
  assert.match(html, /price may be off/);
  assert.match(html, /<span class="liq">only 3 for sale<\/span>/);
  assert.match(html, /<span class="vp num">no price<\/span>/);
  assert.match(html, /<span class="gp num">\u2014<\/span>/);
  assert.match(html, /title="No prices yet"/);
  matchSnapshot('gems-low-liquidity', html);
});

test('render snapshot: gems-empty states', async () => {
  const { GC, tab, view, env } = await R.tabInput('gems');
  const render = results => tab.render({ ...view, results }, { selected: null }, env).html;
  const none = render({ colorStats: {}, gemPicks: [] });
  assert.equal(none, '<div class="empty">No prices for this league yet.</div>');
  const r = plain(view.results);
  r.colorStats[bestColour(r)].bingo = [];
  r.gemPicks = [];
  const html = render(r);
  assert.match(html, /<div class="empty">No prices yet<\/div>/);
  assert.doesNotMatch(html, /Best gems to transfigure/);
  assert.equal(GC.tabHtml.renderSpecificHtml([], env), '');
  matchSnapshot('gems-no-bingo', html);
});

test('render snapshot: harvest-low-stash (player listings)', async () => {
  const { tab, view } = await R.tabInput('catalysts');
  const r = plain(view.res);
  r.isExchange = false;
  Object.assign(r.items[0], { lowLiquidity: true, listingCount: 2 });
  Object.assign(r.items[r.items.length - 1], { lowLiquidity: true, listingCount: 0 });
  const html = tab.render({ res: r }).html;
  assert.match(html, /<div class="hrow dim"/);
  assert.match(html, /<span class="liq" title="Few trades[^"]*">only 2 for sale<\/span>/);
  assert.match(html, /hardly any for sale/);
  assert.match(html, /Currency Exchange prices are unavailable/);
  matchSnapshot('harvest-low-stash', html);
});

test('render snapshot: harvest-low-exchange, nothing to swap', async () => {
  const { tab, view } = await R.tabInput('delirium');
  const r = plain(view.res);
  assert.notEqual(r.isExchange, false, 'delirium fixture is exchange data');
  Object.assign(r.items[0], { lowLiquidity: true });
  for (const i of r.items) i.swap = false;
  const html = tab.render({ res: r }).html;
  assert.match(html, /<div class="hrow dim"/);
  assert.match(html, /<span class="liq" title="Few trades[^"]*">no recent trades<\/span>/);
  assert.match(html, /Not worth swapping anything right now/);
  assert.doesNotMatch(html, /\u21C4 Swap/);
  matchSnapshot('harvest-low-exchange', html);
});

test('empty states of the harvest, essences, forbidden and bosses tabs', async () => {
  const { GC } = R.setup();
  const ui = GC.tabHtml;
  const tab = id => GC.registry.TABS.find(t => t.id === id);
  // An unavailable fetch (`_unavailable`) leaves res null.
  assert.equal(tab('catalysts').render({ res: null }).html, '<div class="empty">No Catalysts prices for this league yet.</div>');
  assert.equal(tab('delirium').render({ res: null }).html, '<div class="empty">No Delirium Orbs prices for this league yet.</div>');
  assert.equal(tab('essences').render({ tiers: [] }).html, '<div class="empty">No Essences prices for this league yet.</div>');
  assert.equal(tab('essences').render({ tiers: null }).html, '<div class="empty">No Essences prices for this league yet.</div>');
  assert.equal(ui.renderFJewelsHtml(null), '<div class="empty">No Forbidden Jewel prices for this league yet.</div>');
  assert.equal(ui.renderFJewelsHtml({ flame: {}, flesh: {} }), '<div class="empty">No Forbidden Jewel prices for this league yet.</div>');
  const bosses = ui.renderBossesHtml([], { mode: 'normal', sort: 'profit', dir: -1, open: null });
  assert.doesNotMatch(bosses, /class="bitem/);
  matchSnapshot('bosses-empty', bosses);
});
