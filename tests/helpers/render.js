'use strict';
// Builds each tab's panel HTML the way src/content.js loadTab() does: the real
// loader fetch functions (served from tests/fixtures/covens) → process* →
// render*Html, all in one vm context.
//
// loadTab() builds its render inputs inline (gcp lookup, lifeforce icon
// enrichment, essence lifeforce, boss results), so those steps are replicated
// here line for line. PR4 (tab registry) should move them into reusable
// per-tab builders so this file can call them instead of copying them.
const { load } = require('./load');

const LEAGUE = 'covens';
// Fixed league context: no index-state lookup, no dependence on fetch order.
const CTX = { leagueName: 'Covens', slug: LEAGUE };

function lifeforceWithIcons(lfData, itemData) {
  const itemIcons = {};
  for (const l of (itemData.lines || [])) { if (l.name && l.icon) itemIcons[l.name] = l.icon; }
  return { ...lfData, icons: { ...itemIcons, ...(lfData.icons || {}) } };
}

// A fresh context per call: the loader cache never leaks between cases.
function setup() {
  const env = load({ content: true });
  return { c: env.ctx, ui: env.ui, lg: LEAGUE };
}

// opts: { topN, lq, selected, ctx }. Returns the processGems() results and
// the renderGems() ui object, so tests can also render altered copies.
async function gemsInput(opts = {}) {
  const { c, ui, lg } = setup();
  const topN = opts.topN ?? 8;
  const gemLQ = opts.lq || { level: 1, quality: 0 };
  const [data, currData] = await Promise.all([
    c.fetchItems(lg, 'SkillGem'),
    c.fetchExchange(lg, 'Currency').catch(() => ({ lines: [], items: [] })),
  ]);
  const currLines = c.normalizeExchangeData(currData).lines;
  const gcpLine   = currLines.find(l => l.name === "Gemcutter's Prism");
  const gcp = { price: gcpLine ? (gcpLine.primaryValue || 0) : 0, icon: gcpLine ? (gcpLine.icon || '') : '' };
  const results = c.processGems(data, topN, gemLQ);
  const gemUi = {
    topN, lq: gemLQ, gcp, selected: opts.selected ?? null,
    ctx: 'ctx' in opts ? opts.ctx : CTX,
  };
  return { ui, results, gemUi };
}

async function gemsHtml(opts = {}) {
  const { ui, results, gemUi } = await gemsInput(opts);
  return ui.renderGemsHtml(results, gemUi);
}

async function fjewelsHtml() {
  const { c, ui, lg } = setup();
  const [stashData, itemData] = await Promise.allSettled([
    c.fetchStash(lg, 'ForbiddenJewel'),
    c.fetchItems(lg, 'UniqueJewel'),
  ]);
  const stash = stashData.status === 'fulfilled' ? stashData.value : null;
  const item  = itemData.status  === 'fulfilled' ? itemData.value  : null;
  const data = stash || item || { lines: [] };
  return ui.renderFJewelsHtml(c.processFJewels(data));
}

// bossUi: { sort, dir, open } — content.js starts at { sort: 'best', dir: -1, open: null }.
async function bossesHtml(bossUi = { sort: 'best', dir: -1, open: null }) {
  const { c, ui, lg } = setup();
  const priceData = await c.fetchBossPrices(lg);
  const bossView = c.BOSS_DATA.map(boss => ({
    boss,
    normal: c.processBoss(boss, 'normal', priceData),
    uber:   c.processBoss(boss, 'uber',   priceData),
  }));
  return ui.renderBossesHtml(bossView, bossUi);
}

async function essencesHtml() {
  const { c, ui, lg } = setup();
  const cfg = c.HARVEST_TABS.essences;
  const [data, lfData, itemData] = await Promise.all([
    (cfg.useExchange ? c.fetchExchange(lg, cfg.type) : c.fetchItems(lg, cfg.type)),
    c.fetchLifeforce(lg),
    cfg.useExchange ? c.fetchItems(lg, cfg.type).catch(() => ({ lines: [] })) : Promise.resolve({ lines: [] }),
  ]);
  return essencesTabHtml(ui, c.processEssences(data, lifeforceWithIcons(lfData, itemData)));
}

// loadTab's essences render: one block per tier, or the empty state.
function essencesTabHtml(ui, tiers) {
  return tiers && tiers.length
    ? tiers.map(res => ui.harvestBlockHtml({ ...res, lfName: 'Primal Crystallised Lifeforce', lfCount: 30 },
        { title: `${res.tier} Essences`, noun: ui.HARVEST_COPY.essences.noun })).join('')
    : '<div class="empty">No Essences prices for this league yet.</div>';
}

// catalysts / delirium (the generic Harvest branch of loadTab). Returns the
// processHarvest() result (null when unavailable) and the render options.
async function harvestInput(tab) {
  const { c, ui, lg } = setup();
  const cfg = c.HARVEST_TABS[tab];
  const copy = ui.HARVEST_COPY[tab] || { name: cfg.label, noun: 'item' };
  const [dataResult, lfData, itemData] = await Promise.all([
    (cfg.useExchange ? c.fetchExchange(lg, cfg.type) : c.fetchItems(lg, cfg.type))
      .catch(() => ({ lines: [], _unavailable: true })),
    c.fetchLifeforce(lg),
    cfg.useExchange ? c.fetchItems(lg, cfg.type).catch(() => ({ lines: [] })) : Promise.resolve({ lines: [] }),
  ]);
  const res = dataResult._unavailable ? null : c.processHarvest(dataResult, lifeforceWithIcons(lfData, itemData), cfg);
  const opt = res ? { noun: copy.noun, showProb: res.showProb, weightsNote: cfg.weightsNote } : null;
  return { ui, res, opt, copy };
}

// loadTab's choice between the block and the empty state.
function harvestTabHtml(ui, res, opt, copy) {
  const empty = `<div class="empty">No ${ui.escHtml(copy.name)} prices for this league yet.</div>`;
  return res ? ui.harvestBlockHtml(res, opt) : empty;
}

async function harvestHtml(tab) {
  const { ui, res, opt, copy } = await harvestInput(tab);
  return harvestTabHtml(ui, res, opt, copy);
}

module.exports = { gemsInput, gemsHtml, fjewelsHtml, bossesHtml, essencesHtml, essencesTabHtml, harvestInput, harvestTabHtml, harvestHtml, setup, CTX };
