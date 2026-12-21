'use strict';
// Boss drop prices come from the plain line of a unique, not its 6L/5L lines.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { load, plain, ROOT } = require('./helpers/load');

const HAND = path.join(ROOT, 'tests', 'fixtures', 'hand', 'boss_link_variants.json');
const linkLines = () => JSON.parse(fs.readFileSync(HAND, 'utf8')).lines;

test('plainUniquePrices prefers the plain line over 6L/5L and variants', () => {
  const { ctx } = load();
  const p = plain(ctx.plainUniquePrices(linkLines()));
  assert.equal(p['Voidforge'], 1176);
  assert.equal(p['Two Plain'], 60, 'most listed plain line wins');
  assert.equal(p['Linked Only'], 200, 'no plain line: cheapest');
});

test('fetchBossPrices uses the plain line for unique drops', async () => {
  const lines = linkLines();
  const { ctx } = load({
    fetch: async url => {
      if (url.includes('/data/index-state')) {
        return { ok: true, status: 200, json: async () => ({ economyLeagues: [{ name: 'Covens', url: 'covens' }] }) };
      }
      if (url.includes('type=UniqueArmour')) return { ok: true, status: 200, json: async () => ({ lines }) };
      return { ok: false, status: 404, json: async () => ({}) };
    },
  });
  const r = await ctx.fetchBossPrices('covens');
  assert.equal(r.prices['Voidforge'], 1176);
  assert.equal('unidPrices' in r, false);
});

// ── Forbidden jewels: normal vs Uber pool ────────────────────────────────
const fj = (name, passive, div, chaos, asc) => ({ name: passive, variant: name, divineValue: div, chaosValue: chaos,
  metadata: asc ? { ascendancy: asc } : undefined });
const FJ_LINES = [
  fj('Forbidden Flame', 'A', 1, 100),
  fj('Forbidden Flame', 'B', 3, 300),
  fj('Forbidden Flame', 'Nine Lives', 20, 2000),       // Uber-only
  fj('Forbidden Flame', 'Relic Thing', 50, 5000, 'Reliquarian'),  // can't roll
  fj('Forbidden Flesh', 'C', 2, 200),
];

test('processFJewels splits the normal pool from the Uber pool', () => {
  const { ctx } = load();
  const r = plain(ctx.processFJewels({ lines: FJ_LINES }));
  assert.equal(r.flame.normal.total, 2);
  assert.equal(r.flame.uber.total, 3, 'Reliquarian left out');
  assert.equal(r.flame.normal.avg, 2);
  assert.equal(r.flame.normal.median, 2);
  assert.equal(r.flame.uber.median, 3);
  assert.equal(r.flame.uber.avg, 8);
  assert.equal(r.flame.uber.avgC, 800);
  assert.equal(r.flesh.normal.avgC, 200);
});

test('processBoss prices Forbidden drops from the pool mean per version', () => {
  const { ctx } = load();
  const boss = {
    additionalDrops: [{ name: 'Forbidden Flame', rate: 0.05 }],
    normal: { entry: [], drops: [{ name: 'U', rate: 1 }] },
    uber:   { entry: [], drops: [{ name: 'U', rate: 1 }] },
  };
  const priceData = {
    prices: { U: 10, 'Forbidden Flame': 99999 },  // catch-all line is ignored
    forbidden: plain(ctx.forbiddenEstimates({ lines: FJ_LINES })),
  };
  const n = ctx.processBoss(boss, 'normal', priceData);
  const u = ctx.processBoss(boss, 'uber', priceData);
  assert.equal(n.additionalDrops[0].price, 200);
  assert.equal(u.additionalDrops[0].price, 800);
  assert.equal(n.additionalDrops[0].est, true);
  assert.equal(n.dropEv, 10 + 0.05 * 200);
  assert.equal(u.dropEv, 10 + 0.05 * 800);
});

test('processBoss falls back to the listed price without an estimate', () => {
  const { ctx } = load();
  const boss = { additionalDrops: [{ name: 'Forbidden Flame', rate: 0.1 }], normal: { entry: [], drops: [] } };
  const r = ctx.processBoss(boss, 'normal', { prices: { 'Forbidden Flame': 50 }, forbidden: {} });
  assert.equal(r.additionalDrops[0].price, 50);
  assert.equal(r.additionalDrops[0].est, undefined);
});
