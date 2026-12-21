'use strict';
// Regression tests for loader.js fixes (each failed before the fix).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, fixture, fixtureFetch, plain } = require('./helpers/load');

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const C = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };

// ── a. Divine Font: 3 distinct gems, pick best ───────────────────────────
test('Divine Font: best-of-3 without replacement on a 4-gem hand pool', () => {
  const { ctx, run } = load();
  run(`TRANSFIG_GEMS = { r: ['A of X','B of X','C of X','D of X'], g: [], b: [] }`);
  const r = ctx.processGems({ lines: [
    { name: 'A of X', gemLevel: 1, chaosValue: 40, count: 1 },
    { name: 'B of X', gemLevel: 1, chaosValue: 30, count: 1 },
    { name: 'C of X', gemLevel: 1, chaosValue: 20, count: 1 },
    { name: 'D of X', gemLevel: 1, chaosValue: 10, count: 1 },
  ] });
  // C(4,3)=4 triples; A is in 3 of them, B is best in the remaining one.
  near(r.colorStats.r.poolEv, 40 * 3 / 4 + 30 * 1 / 4);
  near(r.colorStats.r.hitProb, 3 / 4);
  for (const g of r.colorStats.r.bingo) near(g.prob, 3 / 4);
  assert.equal(r.colorStats.g.poolEv, 0);
  assert.equal(r.colorStats.g.poolSize, 0);
});

test('Divine Font: unlisted gems occupy pool slots at price 0', () => {
  const { ctx, run } = load();
  run(`TRANSFIG_GEMS = { r: ['A of X','B of X','C of X','D of X','E of X'], g: [], b: [] }`);
  const r = ctx.processGems({ lines: [{ name: 'A of X', gemLevel: 1, chaosValue: 100 }] });
  // P(A among 3 of 5) = 3/5
  near(r.colorStats.r.poolEv, 60);
  assert.equal(r.colorStats.r.poolSize, 5);
  assert.equal(r.colorStats.r.bingo.length, 1);
});

test('Divine Font: pool smaller than 3 shows every gem', () => {
  const { ctx, run } = load();
  run(`TRANSFIG_GEMS = { r: ['A of X','B of X'], g: [], b: [] }`);
  const r = ctx.processGems({ lines: [
    { name: 'A of X', gemLevel: 1, chaosValue: 7 }, { name: 'B of X', gemLevel: 1, chaosValue: 3 }] });
  near(r.colorStats.r.poolEv, 7);
  near(r.colorStats.r.hitProb, 1);
});

test('Divine Font: Covens fixture sanity', () => {
  const { ctx } = load();
  const r = ctx.processGems(fixture('stash_SkillGem.json'));
  for (const c of ['r', 'g', 'b']) {
    const s = r.colorStats[c];
    const n = s.poolSize;
    near(s.hitProb, 3 / n);
    // recompute independently
    const prices = ctx.TRANSFIG_GEMS[c].filter(x => !x.endsWith('of Trarthus'))
      .map(x => { const v = r.gemPicks.flatMap(p => p.variants).find(v => v.name === x); return v ? v.sellPrice : 0; })
      .sort((a, b) => b - a);
    const ev = prices.reduce((s, p, i) => s + p * C(n - 1 - i, 2) / C(n, 3), 0);
    near(s.poolEv, ev, 1e-6);
    assert.ok(s.poolEv > 0 && s.poolEv <= prices[0]);
    // probabilities of being best sum to 1
    let sum = 0; for (let i = 0; i < n; i++) sum += C(n - 1 - i, 2) / C(n, 3);
    near(sum, 1, 1e-9);
  }
});

// ── h. Liquidity / passthrough on gems ───────────────────────────────────
test('processGems: liquidity, trend, divine, tradeFilter, detailsId, best', () => {
  const { ctx, run } = load();
  run(`TRANSFIG_GEMS = { r: ['A of X','A of Y','B of Z'], g: [], b: [] }`);
  assert.equal(ctx.LOW_LISTING, 5);
  const tf = { query: { type: 'A' } };
  const r = ctx.processGems({ lines: [
    { name: 'A of X', gemLevel: 1, chaosValue: 50, count: 9, listingCount: 3, divineValue: 0.2,
      sparkLine: { totalChange: -12.5 }, tradeFilter: tf, detailsId: 'a-of-x-1' },
    { name: 'A of Y', gemLevel: 1, chaosValue: 5, count: 8 },
  ] });
  const pick = r.gemPicks.find(p => p.baseName === 'A');
  const ax = pick.variants.find(v => v.name === 'A of X');
  assert.equal(ax.listingCount, 3);
  assert.equal(ax.lowLiquidity, true);
  assert.equal(ax.trend, -12.5);
  assert.equal(ax.divine, 0.2);
  assert.deepEqual(plain(ax.tradeFilter), tf);
  assert.equal(ax.detailsId, 'a-of-x-1');
  assert.equal(ax.best, true);
  const ay = pick.variants.find(v => v.name === 'A of Y');
  assert.equal(ay.listingCount, 8); // falls back to count
  assert.equal(ay.lowLiquidity, false);
  assert.equal(ay.trend, null);
  assert.equal(ay.divine, null);
  assert.equal(ay.best, false);
  const bz = r.gemPicks.find(p => p.baseName === 'B').variants[0];
  assert.equal(bz.listed, false);
  assert.equal(bz.best, false);
  const bingoA = r.colorStats.r.bingo.find(g => g.name === 'A of X');
  assert.equal(bingoA.lowLiquidity, true);
  assert.equal(bingoA.detailsId, 'a-of-x-1');
});

// ── b. Harvest swap excludes the input type ──────────────────────────────
function handHarvest(ctx, lfPrice) {
  return ctx.processHarvest({ lines: [
    { name: 'A', primaryValue: 10 }, { name: 'B', primaryValue: 4 }, { name: 'C', primaryValue: 1 },
  ] }, { prices: { LF: lfPrice } }, { lifeforce: 'LF', cost: 10, weights: { A: 0.5, B: 0.25, C: 0.25 } });
}

test('processHarvest: swapEv excludes the item being swapped', () => {
  const { ctx } = load();
  const r = handHarvest(ctx, 0.1); // craftCost 1
  const by = Object.fromEntries(r.items.map(i => [i.name, i]));
  near(by.A.swapEv, (0.25 * 4 + 0.25 * 1) / 0.5);   // 2.5
  near(by.B.swapEv, (0.5 * 10 + 0.25 * 1) / 0.75);  // 7
  near(by.C.swapEv, (0.5 * 10 + 0.25 * 4) / 0.75);  // 8
  near(by.A.swapGain, 2.5 - 1 - 10);
  near(by.B.swapGain, 7 - 1 - 4);
  near(by.C.swapGain, 8 - 1 - 1);
  assert.deepEqual(r.items.map(i => i.swap), [false, true, true]);
  near(r.netEv, 6);
  assert.equal(r.anySwap, true);
  near(r.craftThresh, r.poolEv - r.craftCost);
});

test('processHarvest: nothing worth swapping', () => {
  const { ctx } = load();
  const r = handHarvest(ctx, 100); // craftCost 1000
  assert.equal(r.anySwap, false);
  assert.ok(r.netEv < 0);
});

test('processHarvest: volume-derived probs also use exclusion', () => {
  const { ctx } = load();
  const r = ctx.processHarvest({ lines: [
    { name: 'A', primaryValue: 2, volume: 20 }, { name: 'B', primaryValue: 1, volume: 30 },
  ] }, { prices: { LF: 0 } }, { lifeforce: 'LF', cost: 30 });
  const by = Object.fromEntries(r.items.map(i => [i.name, i]));
  near(by.A.swapEv, 1); // always becomes B
  near(by.B.swapEv, 2); // always becomes A
  near(by.B.swapGain, 1);
});

test('processHarvest: single-item pool has no swap target', () => {
  const { ctx } = load();
  const r = ctx.processHarvest({ lines: [{ name: 'A', primaryValue: 2 }] }, { prices: {} }, { lifeforce: 'LF', cost: 30 });
  assert.equal(r.items[0].swapEv, 0);
  assert.equal(r.items[0].swap, false);
});

test('processEssences: uniform swap excludes input', () => {
  const { ctx } = load();
  const raw = { lines: [
    { name: 'Deafening Essence of A', primaryValue: 9 },
    { name: 'Deafening Essence of B', primaryValue: 3 },
    { name: 'Deafening Essence of C', primaryValue: 0 },
  ] };
  const [t] = ctx.processEssences(raw, { prices: { 'Primal Crystallised Lifeforce': 0.05 } }); // cost 1.5
  const by = Object.fromEntries(t.items.map(i => [i.name.split(' ').pop(), i]));
  near(by.A.swapEv, 1.5); near(by.B.swapEv, 4.5); near(by.C.swapEv, 6);
  near(by.C.swapGain, 6 - 1.5 - 0);
  near(t.netEv, 4.5);
  assert.equal(t.anySwap, true);
  assert.equal(by.A.swap, false);
});

// ── h/i. Harvest liquidity and weight coverage ───────────────────────────
test('processHarvest: exchange volume → listingCount/lowLiquidity', () => {
  const { ctx } = load();
  const raw = { items: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }],
    lines: [{ id: 'a', primaryValue: 1, volumePrimaryValue: 0 }, { id: 'b', primaryValue: 2, volumePrimaryValue: 40 },
            { id: 'c', primaryValue: 3 }] };
  const r = ctx.processHarvest(raw, { prices: {} }, { lifeforce: 'LF', cost: 30, useExchange: true });
  const by = Object.fromEntries(r.items.map(i => [i.name, i]));
  assert.equal(by.A.lowLiquidity, true);
  assert.equal(by.A.listingCount, 0);
  assert.equal(by.B.lowLiquidity, false);
  assert.equal(by.B.listingCount, 40);
  assert.equal(by.C.lowLiquidity, false);
  assert.equal(by.C.listingCount, null);
});

test('processHarvest: reports unweighted and missingWeighted names (Covens deli orbs)', () => {
  const { ctx } = load();
  const cfg = ctx.HARVEST_TABS.delirium;
  const r = ctx.processHarvest(fixture('exchange_DeliriumOrb.json'), { prices: {} }, cfg);
  const onExchange = new Set(r.items.map(i => i.name));
  const weighted = Object.keys(cfg.weights);
  assert.deepEqual(plain(r.unweighted).sort(), [...onExchange].filter(n => !(n in cfg.weights)).sort());
  assert.deepEqual(plain(r.missingWeighted).sort(), weighted.filter(n => !onExchange.has(n)).sort());
  for (const n of r.unweighted) assert.equal(r.items.find(i => i.name === n).prob, 0);
  const noW = ctx.processHarvest({ lines: [{ name: 'A', primaryValue: 1 }] }, {}, { lifeforce: 'LF', cost: 1 });
  assert.deepEqual(plain(noW.unweighted), []);
  assert.deepEqual(plain(noW.missingWeighted), []);
});

// ── c. Cache bust ────────────────────────────────────────────────────────
test('bustLeague clears exchange/stash/items caches so Refresh refetches', async () => {
  const { ctx, fetchCalls } = load();
  await ctx.fetchExchange('covens', 'Fossil');
  await ctx.fetchStash('covens', 'ForbiddenJewel');
  await ctx.fetchItems('covens', 'UniqueJewel');
  await ctx.fetchExchange('standard', 'Fossil').catch(() => {});
  const n = fetchCalls.length;
  ctx.bustLeague('covens');
  await ctx.fetchExchange('covens', 'Fossil');
  await ctx.fetchStash('covens', 'ForbiddenJewel');
  await ctx.fetchItems('covens', 'UniqueJewel');
  const re = fetchCalls.slice(n).filter(u => !u.includes('index-state'));
  assert.equal(re.filter(u => u.includes('type=Fossil')).length, 1);
  assert.equal(re.filter(u => u.includes('type=ForbiddenJewel')).length, 1);
  assert.equal(re.filter(u => u.includes('type=UniqueJewel')).length, 1);
});

test('bustCache(league, type) refetches exchange data', async () => {
  const { ctx, fetchCalls } = load();
  await ctx.fetchExchange('covens', 'Fossil');
  const n = fetchCalls.length;
  ctx.bustCache('covens', 'Fossil');
  await ctx.fetchExchange('covens', 'Fossil');
  assert.equal(fetchCalls.slice(n).filter(u => u.includes('type=Fossil')).length, 1);
  // legacy prefixed style still works
  await ctx.fetchStash('covens', 'ForbiddenJewel');
  const m = fetchCalls.length;
  ctx.bustCache('covens', 'stash-ForbiddenJewel');
  await ctx.fetchStash('covens', 'ForbiddenJewel');
  assert.equal(fetchCalls.length, m + 1);
});

// ── d. League-aware intercept fallback ───────────────────────────────────
const emptyGems = url => url.includes('type=SkillGem')
  ? { ok: true, status: 200, json: async () => ({ lines: [] }) } : fixtureFetch(url);
const gemUrl = 'https://poe.ninja/poe1/api/economy/stash/current/item/overview?league=Covens&type=SkillGem';

test('intercept fallback resolves when data arrives while waiting', async () => {
  const { ctx, post } = load({ fetch: emptyGems });
  ctx.INTERCEPT_TIMEOUT = 2000;
  const p = ctx.fetchItems('covens', 'SkillGem');
  setTimeout(() => post({ __gc: true, url: gemUrl, data: { lines: [{ name: 'x' }] } }), 20);
  const d = await p;
  assert.equal(d.lines[0].name, 'x');
});

test('intercept fallback never returns another league\'s data', async () => {
  const { ctx, post, location } = load({ fetch: emptyGems });
  ctx.INTERCEPT_TIMEOUT = 60;
  post({ __gc: true, url: gemUrl, data: { lines: [{ name: 'covens-gem' }] } });
  const d = await ctx.fetchItems('covens', 'SkillGem');
  assert.equal(d.lines[0].name, 'covens-gem');
  location.pathname = '/poe1/economy/standard/skill-gems';
  await assert.rejects(ctx.fetchItems('standard', 'SkillGem'), /No data from stash API/);
  // re-armable: a later intercept for standard satisfies a new wait
  const p = ctx.fetchItems('standard', 'SkillGem');
  setTimeout(() => post({ __gc: true, url: gemUrl.replace('Covens', 'Standard'), data: { lines: [{ name: 'std-gem' }] } }), 10);
  assert.equal((await p).lines[0].name, 'std-gem');
});

test('intercepted non-SkillGem stash data does not overwrite the gem cache', async () => {
  const { ctx, post } = load({ fetch: emptyGems });
  ctx.INTERCEPT_TIMEOUT = 60;
  post({ __gc: true, url: gemUrl.replace('SkillGem', 'UniqueJewel'), data: { lines: [{ name: 'jewel' }] } });
  await assert.rejects(ctx.fetchItems('covens', 'SkillGem'));
});

// ── e. League names ──────────────────────────────────────────────────────
test('resolveLeagueName uses index-state and caches it', async () => {
  const { ctx, fetchCalls } = load();
  assert.equal(await ctx.resolveLeagueName('covenshc'), 'Hardcore Covens');
  assert.equal(await ctx.resolveLeagueName('allflamehc'), 'Hardcore Allflame');
  assert.equal(await ctx.resolveLeagueName('covens'), 'Covens');
  assert.equal(fetchCalls.filter(u => u.includes('index-state')).length, 1);
  assert.equal(fetchCalls[0], 'https://poe.ninja/poe1/api/data/index-state');
});

test('resolveLeagueName prefers index-state over guessing', async () => {
  const { ctx, fetchCalls } = load({ fetch: url => url.includes('index-state')
    ? { ok: true, json: async () => ({ economyLeagues: [{ name: 'Phrecia 2.0', url: 'phrecia' }] }) }
    : fixtureFetch(url.replace(/league=[^&]+/, 'league=Covens')) });
  assert.equal(await ctx.resolveLeagueName('phrecia'), 'Phrecia 2.0');
  await ctx.fetchExchange('phrecia', 'Fossil');
  const first = fetchCalls.find(u => u.includes('type=Fossil'));
  assert.ok(first.includes('league=' + encodeURIComponent('Phrecia 2.0')), first);
});

test('resolveLeagueName falls back to normalizeLeague', async () => {
  const { ctx } = load({ fetch: () => { throw new Error('offline'); } });
  assert.equal(await ctx.resolveLeagueName('foohc'), 'Hardcore Foo');
});

test('leagueFromUrl defaults to Standard', () => {
  const { run } = load({ pathname: '/' });
  assert.equal(run('leagueFromUrl()'), 'Standard');
});

// ── f. Forbidden jewel priced/total counts ───────────────────────────────
test('processFJewels exposes priced and total counts', () => {
  const { ctx } = load();
  const r = ctx.processFJewels({ lines: [
    { name: 'P1', variant: 'Forbidden Flame', divineValue: 2 },
    { name: 'P2', variant: 'Forbidden Flame', divineValue: 4 },
    { name: 'P3', variant: 'Forbidden Flame', divineValue: 0 },
    { name: 'P4', variant: 'Forbidden Flame' },
  ] });
  assert.equal(r.flame.all.priced, 2);
  assert.equal(r.flame.all.total, 4);
  const cov = ctx.processFJewels(fixture('stash_ForbiddenJewel.json'));
  assert.ok(cov.flame.all.total >= cov.flame.all.priced && cov.flame.all.priced > 0);
});

// ── g. Boss uncounted drops ──────────────────────────────────────────────
test('processBoss marks uncounted drops with reasons', () => {
  const { ctx } = load();
  const boss = {
    additionalDrops: [{ name: 'AddNoPrice', rate: 0.5 }],
    normal: {
      entry: [],
      drops: [{ name: 'U1', rate: 0.6 }, { name: 'U2', rate: null }],
      extraDrops: [{ name: 'E', rate: 0.1 }],
    },
  };
  const r = ctx.processBoss(boss, 'normal', { prices: { U1: 10, U2: 50, E: 1 }, unidPrices: {} });
  assert.equal(r.drops[0].counted, true);
  assert.equal(r.drops[1].counted, false);
  assert.equal(r.extraDrops[0].counted, true);
  assert.equal(r.additionalDrops[0].counted, false);
  assert.deepEqual(plain(r.uncounted), [
    { name: 'U2', reason: 'no-rate' }, { name: 'AddNoPrice', reason: 'no-price' }]);
});

// ── Review fixes ─────────────────────────────────────────────────────────
test('processBoss lists unpriced entry items as uncounted', () => {
  const { ctx } = load();
  const boss = { normal: { entry: [{ name: 'Key', qty: 2 }, { name: 'Frag', qty: 1 }], drops: [{ name: 'U', rate: 1 }] } };
  const r = ctx.processBoss(boss, 'normal', { prices: { Frag: 3, U: 10 }, unidPrices: {} });
  assert.equal(r.entryItems[0].counted, false);
  assert.equal(r.entryItems[1].counted, true);
  assert.equal(r.entryCost, 3);
  assert.deepEqual(plain(r.uncounted), [{ name: 'Key', reason: 'entry-no-price' }]);
});

test('intercept listener ignores messages from other frames or origins', async () => {
  const { ctx, post } = load({ fetch: emptyGems });
  ctx.INTERCEPT_TIMEOUT = 60;
  post({ __gc: true, url: gemUrl, data: { lines: [{ name: 'spoof' }] } }, { source: {} });
  post({ __gc: true, url: gemUrl, data: { lines: [{ name: 'spoof' }] } }, { origin: 'https://evil.example' });
  await assert.rejects(ctx.fetchItems('covens', 'SkillGem'));
});

test('intercepted PoE2 responses are not cached under PoE1 keys', async () => {
  const { ctx, post } = load({ fetch: emptyGems });
  ctx.INTERCEPT_TIMEOUT = 60;
  post({ __gc: true, url: gemUrl.replace('/poe1/', '/poe2/'), data: { lines: [{ name: 'poe2' }] } });
  await assert.rejects(ctx.fetchItems('covens', 'SkillGem'));
});

test('leagueFromUrl ignores PoE2 paths', () => {
  const { ctx, location } = load();
  location.pathname = '/poe2/economy/dawn/currency';
  assert.equal(ctx.leagueFromUrl(), 'Standard');
  location.pathname = '/poe1/economy/covens/currency';
  assert.equal(ctx.leagueFromUrl(), 'covens');
});
