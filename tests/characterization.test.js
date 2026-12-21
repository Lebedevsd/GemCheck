'use strict';
// Characterization tests: pin current behaviour that is correct and must survive refactors.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, fixture, plain } = require('./helpers/load');

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('normalizeLeague maps slug suffixes', () => {
  const { run } = load();
  assert.equal(run("normalizeLeague('covens')"), 'Covens');
  assert.equal(run("normalizeLeague('covenshc')"), 'Hardcore Covens');
  assert.equal(run("normalizeLeague('covensssf')"), 'SSF Covens');
  assert.equal(run("normalizeLeague('covenshcssf')"), 'Hardcore SSF Covens');
});

test('leagueFromUrl reads slug from path', () => {
  const { run } = load({ pathname: '/poe1/economy/covenshc/skill-gems' });
  assert.equal(run('leagueFromUrl()'), 'covenshc');
});

test('getColor falls back to u', () => {
  const { run } = load();
  assert.equal(run("getColor('Definitely Not A Gem')"), 'u');
});

test('normalizeExchangeData joins items by id', () => {
  const { ctx } = load();
  const out = ctx.normalizeExchangeData(fixture('exchange_DeliriumOrb.json'));
  assert.equal(out.lines.length, 11);
  const fine = out.lines.find(l => l.name === 'Fine Delirium Orb');
  assert.ok(fine.primaryValue > 0);
  assert.match(fine.icon, /^https:\/\/web\.poecdn\.com\//);
  assert.equal(ctx.normalizeExchangeData(null).lines.length, 0);
});

test('processHarvest: weighted poolEv, craftCost, exclude/nameFilter, sort', () => {
  const { ctx } = load();
  const raw = { lines: [
    { name: 'A Cat', primaryValue: 10 },
    { name: 'B Cat', primaryValue: 1 },
    { name: 'C Cat', primaryValue: 4 },
    { name: 'X Cat', primaryValue: 100 },
    { name: 'Not one', primaryValue: 50 },
  ] };
  const cfg = { lifeforce: 'LF', cost: 30, nameFilter: n => n.includes('Cat'),
    exclude: new Set(['X Cat']), weights: { 'A Cat': 1, 'B Cat': 2, 'C Cat': 1 } };
  const r = ctx.processHarvest(raw, { prices: { LF: 0.1 } }, cfg);
  assert.deepEqual(r.items.map(i => i.name), ['A Cat', 'C Cat', 'B Cat']);
  near(r.craftCost, 3);
  near(r.poolEv, 0.25 * 10 + 0.5 * 1 + 0.25 * 4);
  assert.equal(r.poolSize, 3);
  assert.equal(r.isExchange, true);
  assert.equal(r.lfName, 'LF');
  assert.equal(r.lfCount, 30);
});

test('processHarvest: volume-derived probabilities when no weights', () => {
  const { ctx } = load();
  const raw = { lines: [
    { name: 'A', primaryValue: 2, volume: 20 }, // 10 units
    { name: 'B', primaryValue: 1, volume: 30 }, // 30 units
  ] };
  const r = ctx.processHarvest(raw, { prices: { LF: 0 } }, { lifeforce: 'LF', cost: 30 });
  near(r.items.find(i => i.name === 'A').prob, 0.25);
  near(r.items.find(i => i.name === 'B').prob, 0.75);
});

test('processHarvest returns null on empty pool', () => {
  const { ctx } = load();
  assert.equal(ctx.processHarvest({ lines: [] }, {}, { lifeforce: 'LF', cost: 30 }), null);
});

test('processEssences: Deafening tier uniform poolEv', () => {
  const { ctx } = load();
  const res = ctx.processEssences(fixture('exchange_Essence.json'), { prices: { 'Primal Crystallised Lifeforce': 0.1 } });
  assert.equal(res.length, 1);
  const t = res[0];
  assert.equal(t.tier, 'Deafening');
  near(t.poolEv, t.items.reduce((s, i) => s + i.price, 0) / t.items.length);
  near(t.craftCost, 3);
  assert.equal(t.poolSize, t.items.length);
});

test('processBoss EV sums rated drops minus entry', () => {
  const { ctx } = load();
  const boss = {
    additionalDrops: [{ name: 'Add', rate: 0.5 }],
    normal: {
      entry: [{ name: 'Key', qty: 2 }],
      drops: [{ name: 'U1', rate: 0.6 }, { name: 'U2', rate: 0.4 }],
      extraDrops: [{ name: 'E', rate: 0.1 }],
    },
  };
  const r = ctx.processBoss(boss, 'normal', {
    prices: { Key: 5, U1: 999, U2: 20, E: 100, Add: 4 },
    unidPrices: { U1: 10 },
  });
  near(r.entryCost, 10);
  near(r.dropEv, 0.6 * 10 + 0.4 * 20 + 0.1 * 100 + 0.5 * 4);
  near(r.netEv, r.dropEv - 10);
  assert.equal(ctx.processBoss(boss, 'uber', { prices: {}, unidPrices: {} }), null);
});

test('processFJewels avg over priced variants', () => {
  const { ctx } = load();
  const r = ctx.processFJewels({ lines: [
    { name: 'P1', variant: 'Forbidden Flame', divineValue: 2 },
    { name: 'P2', variant: 'Forbidden Flame', divineValue: 4 },
    { name: 'P3', variant: 'Forbidden Flame', divineValue: 0 },
    { name: 'P4', variant: 'Forbidden Flesh', divineValue: 9 },
  ] });
  near(r.flame.all.avg, 3);
  assert.equal(r.flame.all.min, 2);
  assert.equal(r.flame.all.max, 4);
  assert.equal(r.flame.all.count, 3);
  near(r.flesh.all.avg, 9);
});

test('processGems groups variants from TRANSFIG_GEMS and excludes Trarthus', () => {
  const { ctx, run } = load();
  const r = ctx.processGems(fixture('stash_SkillGem.json'));
  for (const c of ['r', 'g', 'b']) {
    const expected = run(`TRANSFIG_GEMS.${c}.filter(n => !n.endsWith('of Trarthus')).length`);
    assert.equal(r.colorStats[c].poolSize, expected);
  }
  for (const p of r.gemPicks) {
    assert.equal(p.variantCount, p.variants.length);
    assert.equal(p.ev, Math.max(...p.variants.map(v => v.sellPrice)));
    assert.ok(!p.variants.some(v => v.name.endsWith('of Trarthus')));
  }
  for (let i = 1; i < r.gemPicks.length; i++) assert.ok(r.gemPicks[i - 1].ev >= r.gemPicks[i].ev);
});

test('processGems uses cheapest uncorrupted line at requested level/quality', () => {
  const { ctx, run } = load();
  const name = run('TRANSFIG_GEMS.r[0]');
  const r = ctx.processGems({ lines: [
    { name, gemLevel: 1, chaosValue: 50, count: 3 },
    { name, gemLevel: 1, chaosValue: 30, count: 1 },
    { name, gemLevel: 1, chaosValue: 5, corrupted: true },
    { name, gemLevel: 20, chaosValue: 1 },
  ] });
  const v = r.gemPicks.flatMap(p => p.variants).find(x => x.name === name);
  assert.equal(v.sellPrice, 30);
  assert.equal(v.listed, true);
  assert.equal(r.totalLines, 2);
});

test('fetchExchange caches per league/type', async () => {
  const { ctx, fetchCalls } = load();
  const a = await ctx.fetchExchange('covens', 'Fossil');
  const n = fetchCalls.length;
  const b = await ctx.fetchExchange('covens', 'Fossil');
  assert.equal(fetchCalls.length, n);
  assert.equal(a, b);
  assert.equal(plain(a).lines.length, 25);
});
