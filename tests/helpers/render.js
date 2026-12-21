'use strict';
// Builds each tab's panel HTML the way src/content.js loadTab() does: the real
// loader fetch functions (served from tests/fixtures/covens) → process* →
// render*Html, all in one vm context.
//
// loadTab() builds its render inputs inline (gcp lookup, lifeforce icon
// enrichment, harvest copy, boss results), so those steps are replicated
// here line for line. PR4 (tab registry) should move them into reusable
// per-tab builders so this file can call them instead of copying them.
const { load } = require('./load');

const LEAGUE = 'covens';
// Fixed league context: no index-state lookup, no dependence on fetch order.
const CTX = { leagueName: 'Covens', slug: LEAGUE };

// Copy of content.js HARVEST_COPY (a const after the test hook's early
// return, so the hook cannot export it).
const HARVEST_COPY = {
  catalysts:  { name: 'Catalysts',     noun: 'catalyst' },
  essences:   { name: 'Essences',      noun: 'essence of the same tier' },
  delirium:   { name: 'Delirium Orbs', noun: 'Delirium Orb' },
};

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

// opts: { topN, lq, selected, ctx } — the renderGems() ui object.
async function gemsHtml(opts = {}) {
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
  return ui.renderGemsHtml(results, {
    topN, lq: gemLQ, gcp, selected: opts.selected ?? null,
    ctx: 'ctx' in opts ? opts.ctx : CTX,
  });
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
  const tiers = c.processEssences(data, lifeforceWithIcons(lfData, itemData));
  return tiers && tiers.length
    ? tiers.map(res => ui.harvestBlockHtml({ ...res, lfName: 'Primal Crystallised Lifeforce', lfCount: 30 },
        { title: `${res.tier} Essences`, noun: HARVEST_COPY.essences.noun })).join('')
    : '<div class="empty">No Essences prices for this league yet.</div>';
}

// catalysts / delirium (the generic Harvest branch of loadTab).
async function harvestHtml(tab) {
  const { c, ui, lg } = setup();
  const cfg = c.HARVEST_TABS[tab];
  const copy = HARVEST_COPY[tab] || { name: cfg.label, noun: 'item' };
  const [dataResult, lfData, itemData] = await Promise.all([
    (cfg.useExchange ? c.fetchExchange(lg, cfg.type) : c.fetchItems(lg, cfg.type))
      .catch(() => ({ lines: [], _unavailable: true })),
    c.fetchLifeforce(lg),
    cfg.useExchange ? c.fetchItems(lg, cfg.type).catch(() => ({ lines: [] })) : Promise.resolve({ lines: [] }),
  ]);
  const res = dataResult._unavailable ? null : c.processHarvest(dataResult, lifeforceWithIcons(lfData, itemData), cfg);
  const empty = `<div class="empty">No ${ui.escHtml(copy.name)} prices for this league yet.</div>`;
  return res ? ui.harvestBlockHtml(res, { noun: copy.noun, showProb: res.showProb, weightsNote: cfg.weightsNote }) : empty;
}

module.exports = { gemsHtml, fjewelsHtml, bossesHtml, essencesHtml, harvestHtml, HARVEST_COPY, CTX };
