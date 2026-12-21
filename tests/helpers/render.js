'use strict';
// Builds each tab's panel HTML with the real tab registry (GC.registry.TABS:
// load → render, src/ui/registry.js + src/ui/tabs/*.js), the loader fetch functions served from
// tests/fixtures/covens, all in one vm context — the same calls loadTab() makes.
const { load } = require('./load');

const LEAGUE = 'covens';
// Fixed league context: no index-state lookup, no dependence on fetch order.
const CTX = { leagueName: 'Covens', slug: LEAGUE };

// A fresh context per call: the loader cache never leaks between cases.
function setup() {
  const { ctx, GC } = load();
  return { c: ctx, GC, lg: LEAGUE };
}

// opts: { topN, lq, ctx } → the panel-wide env loadTab passes to load/render.
function envOf(opts = {}) {
  return { topN: opts.topN ?? 8, lq: opts.lq || { level: 1, quality: 0 }, ctx: 'ctx' in opts ? opts.ctx : CTX };
}

// Loads one tab. Returns its registry entry, the view, the env and its
// initial UI state, so tests can render altered copies with tab.render.
async function tabInput(id, opts = {}) {
  const { GC, lg } = setup();
  const tab = GC.registry.TABS.find(t => t.id === id);
  const env = envOf(opts);
  const view = await tab.load(lg, env);
  return { GC, tab, view, env, tabUi: tab.initUi ? tab.initUi() : {} };
}

async function tabHtml(id, tabUi, opts = {}) {
  const { tab, view, env, tabUi: initial } = await tabInput(id, opts);
  return tab.render(view, tabUi || initial, env).html;
}

// opts: { topN, lq, selected, ctx }
const gemsHtml = (opts = {}) => tabHtml('gems', { selected: opts.selected ?? null }, opts);
const fjewelsHtml = () => tabHtml('fjewels');
// bossUi: { mode, sort, dir, open } — the Bosses tab starts at { mode: 'normal', sort: 'profit', dir: -1, open: null }.
const bossesHtml = bossUi => tabHtml('bosses', bossUi);
const essencesHtml = () => tabHtml('essences');
// catalysts / delirium
const harvestHtml = id => tabHtml(id);

module.exports = { tabInput, tabHtml, gemsHtml, fjewelsHtml, bossesHtml, essencesHtml, harvestHtml, setup, envOf, CTX };
