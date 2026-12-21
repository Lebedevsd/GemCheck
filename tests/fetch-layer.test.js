'use strict';
// Network/cache layer of src/loader.js: one fetch path, one cache,
// in-flight dedupe, bust semantics and intercept league mapping.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, fixtureFetch } = require('./helpers/load');

const tick = () => new Promise(r => setTimeout(r, 0));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const calls = (fetchCalls, type) => fetchCalls.filter(u => u.includes('type=' + type)).length;

// Fetch stub whose responses for `type` wait until release() is called.
function gated(type) {
  const held = [];
  const fetch = url => {
    if (!url.includes('type=' + type)) return fixtureFetch(url);
    return new Promise(res => held.push(() => res(fixtureFetch(url))));
  };
  const release = async () => {
    for (let i = 0; i < 20 && !held.length; i++) await tick();
    held.splice(0).forEach(r => r());
  };
  return { fetch, release, held };
}

test('concurrent calls for the same key share one request', async () => {
  const g = gated('Currency');
  const { ctx, fetchCalls } = load({ fetch: g.fetch });
  const both = Promise.all([ctx.fetchExchange('covens', 'Currency'), ctx.fetchLifeforce('covens')]);
  await g.release();
  const [cur, lf] = await both;
  assert.equal(calls(fetchCalls, 'Currency'), 1);
  assert.ok(cur.lines.length > 0);
  assert.ok(Object.keys(lf.prices).length > 0);
  // and it is cached afterwards
  await ctx.fetchExchange('covens', 'Currency');
  assert.equal(calls(fetchCalls, 'Currency'), 1);
});

test('concurrent fetchItems and fetchStash dedupe per key', async () => {
  const { ctx, fetchCalls } = load();
  await Promise.all([
    ctx.fetchItems('covens', 'UniqueJewel'), ctx.fetchItems('covens', 'UniqueJewel'),
    ctx.fetchStash('covens', 'ForbiddenJewel'), ctx.fetchStash('covens', 'ForbiddenJewel'),
  ]);
  assert.equal(calls(fetchCalls, 'UniqueJewel'), 1);
  assert.equal(calls(fetchCalls, 'ForbiddenJewel'), 1);
});

test('a failed request is not cached; the next call retries', async () => {
  let fail = true;
  const { ctx, fetchCalls } = load({ fetch: url => url.includes('type=ForbiddenJewel') && fail
    ? { ok: false, status: 503, json: async () => ({}) } : fixtureFetch(url) });
  await assert.rejects(ctx.fetchStash('covens', 'ForbiddenJewel'), /No stash data for ForbiddenJewel \/ covens/);
  const n = calls(fetchCalls, 'ForbiddenJewel');
  fail = false;
  const d = await ctx.fetchStash('covens', 'ForbiddenJewel');
  assert.ok(d.lines.length > 0);
  assert.ok(calls(fetchCalls, 'ForbiddenJewel') > n);
});

test('a thrown fetch error is not cached either', async () => {
  let fail = true;
  const { ctx } = load({ fetch: url => {
    if (url.includes('type=UniqueJewel') && fail) throw new Error('offline');
    return fixtureFetch(url);
  } });
  await assert.rejects(ctx.fetchItems('covens', 'UniqueJewel'), /No data returned for UniqueJewel \/ covens/);
  fail = false;
  assert.ok((await ctx.fetchItems('covens', 'UniqueJewel')).lines.length > 0);
});

test('entries expire after CACHE_TTL', async () => {
  const { ctx, fetchCalls } = load();
  ctx.CACHE_TTL = 30;
  await ctx.fetchExchange('covens', 'Fossil');
  await ctx.fetchExchange('covens', 'Fossil');
  assert.equal(calls(fetchCalls, 'Fossil'), 1);
  await sleep(50);
  await ctx.fetchExchange('covens', 'Fossil');
  assert.equal(calls(fetchCalls, 'Fossil'), 2);
});

test('bust during an in-flight request: the late result does not repopulate the cache', async () => {
  const g = gated('Fossil');
  const { ctx, fetchCalls } = load({ fetch: g.fetch });
  const p = ctx.fetchExchange('covens', 'Fossil');
  for (let i = 0; i < 20 && !g.held.length; i++) await tick();
  ctx.bustLeague('covens');
  // a call after the bust starts its own request instead of joining the stale one
  const q = ctx.fetchExchange('covens', 'Fossil');
  await g.release();
  await g.release();
  assert.ok((await p).lines.length > 0);
  assert.ok((await q).lines.length > 0);
  assert.equal(calls(fetchCalls, 'Fossil'), 2);
  // the post-bust result is the one cached
  await ctx.fetchExchange('covens', 'Fossil');
  assert.equal(calls(fetchCalls, 'Fossil'), 2);
});

test('bust during in-flight with no later caller leaves the cache empty', async () => {
  const g = gated('Fossil');
  const { ctx, fetchCalls } = load({ fetch: g.fetch });
  const p = ctx.fetchExchange('covens', 'Fossil');
  for (let i = 0; i < 20 && !g.held.length; i++) await tick();
  ctx.bustCache('covens', 'Fossil');
  await g.release();
  await p;
  const next = ctx.fetchExchange('covens', 'Fossil');
  await g.release();
  await next;
  assert.equal(calls(fetchCalls, 'Fossil'), 2);
});

test('league variants are tried in order: resolved, normalized, capitalised', async () => {
  const { ctx, fetchCalls } = load({ fetch: url => url.includes('index-state')
    ? { ok: true, json: async () => ({ economyLeagues: [{ name: 'Keepers Hardcore', url: 'keepershc' }] }) }
    : { ok: true, json: async () => ({ lines: [] }) } });
  await assert.rejects(ctx.fetchStash('keepershc', 'ForbiddenJewel'));
  const leagues = fetchCalls.filter(u => u.includes('type=ForbiddenJewel'))
    .map(u => decodeURIComponent(u.match(/league=([^&]+)/)[1]));
  assert.deepEqual(leagues, ['Keepers Hardcore', 'Hardcore Keepers', 'Keepershc']);
});

test('fetchExchange falls back to item overview and keeps retrying the exchange API', async () => {
  const { ctx, fetchCalls } = load({ fetch: url => url.includes('/exchange/')
    ? { ok: false, status: 500, json: async () => ({}) }
    : url.includes('/stash/') && url.includes('type=Oil')
      ? { ok: true, json: async () => ({ lines: [{ name: 'Golden Oil', chaosValue: 9 }] }) }
      : fixtureFetch(url) });
  assert.equal((await ctx.fetchExchange('covens', 'Oil')).lines[0].name, 'Golden Oil');
  const ex = () => fetchCalls.filter(u => u.includes('/exchange/') && u.includes('type=Oil')).length;
  const st = () => fetchCalls.filter(u => u.includes('/stash/') && u.includes('type=Oil')).length;
  const [e1, s1] = [ex(), st()];
  await ctx.fetchExchange('covens', 'Oil');
  assert.ok(ex() > e1, 'exchange retried');
  assert.equal(st(), s1, 'item overview served from cache');
});

// ── intercept league mapping ─────────────────────────────────────────────
const emptyGems = url => url.includes('type=SkillGem')
  ? { ok: true, status: 200, json: async () => ({ lines: [] }) } : fixtureFetch(url);
const gemUrl = lg => `https://poe.ninja/poe1/api/economy/stash/current/item/overview?league=${encodeURIComponent(lg)}&type=SkillGem`;

test('intercept is cached under the request\'s league, not the page\'s', async () => {
  const { ctx, post, location } = load({ fetch: emptyGems });
  ctx.INTERCEPT_TIMEOUT = 60;
  await ctx.resolveLeagueName('covenshc'); // index-state known
  // page already navigated to covens, but a late response for HC arrives
  location.pathname = '/poe1/economy/covens/skill-gems';
  post({ __gc: true, url: gemUrl('Hardcore Covens'), data: { lines: [{ name: 'hc-gem' }] } });
  await assert.rejects(ctx.fetchItems('covens', 'SkillGem'), /No data from stash API/);
  assert.equal((await ctx.fetchItems('covenshc', 'SkillGem')).lines[0].name, 'hc-gem');
});

test('intercepted exchange data is filed under the request league too', async () => {
  const { ctx, post, fetchCalls } = load();
  await ctx.resolveLeagueName('covens');
  post({ __gc: true, url: 'https://poe.ninja/poe1/api/economy/exchange/current/overview?league=Hardcore+Covens&type=Fossil',
    data: { lines: [{ id: 'x' }], items: [] } });
  const d = await ctx.fetchExchange('covenshc', 'Fossil');
  assert.equal(d.lines[0].id, 'x');
  assert.equal(calls(fetchCalls, 'Fossil'), 0);
});

test('unknown request league falls back to the page league', async () => {
  const { ctx, post } = load({ fetch: emptyGems });
  ctx.INTERCEPT_TIMEOUT = 60;
  post({ __gc: true, url: gemUrl('Mystery League'), data: { lines: [{ name: 'm' }] } });
  assert.equal((await ctx.fetchItems('covens', 'SkillGem')).lines[0].name, 'm');
});

test('mixed-case page URL: intercept satisfies the SkillGem wait', async () => {
  const { ctx, post } = load({ fetch: emptyGems, pathname: '/poe1/economy/Covens/skill-gems' });
  ctx.INTERCEPT_TIMEOUT = 2000;
  const p = ctx.fetchItems('Covens', 'SkillGem'); // index-state loads, maps Covens → covens
  setTimeout(() => post({ __gc: true, url: gemUrl('Covens'), data: { lines: [{ name: 'mixed' }] } }), 30);
  assert.equal((await p).lines[0].name, 'mixed');
});

// ── timeouts ─────────────────────────────────────────────────────────────
test('a stalled request times out, tries the next variant, and is not shared forever', async () => {
  let stall = true;
  const signals = [];
  const { ctx, fetchCalls } = load({ fetch: (url, init) => {
    if (url.includes('type=ForbiddenJewel') && stall) { signals.push(init.signal); return new Promise(() => {}); }
    return fixtureFetch(url);
  } });
  ctx.FETCH_TIMEOUT = 20;
  const t0 = Date.now();
  await assert.rejects(ctx.fetchStash('covens', 'ForbiddenJewel'), /No stash data for ForbiddenJewel/);
  assert.ok(Date.now() - t0 < 1000);
  assert.ok(signals.length >= 1 && signals.every(s => s.aborted), 'every stalled attempt aborted');
  assert.equal(calls(fetchCalls, 'ForbiddenJewel'), signals.length); // all variants tried
  stall = false;
  assert.ok((await ctx.fetchStash('covens', 'ForbiddenJewel')).lines.length > 0);
});

test('SkillGem intercept wait is unaffected by the fetch timeout', async () => {
  const { ctx, post } = load({ fetch: url => url.includes('type=SkillGem') ? new Promise(() => {}) : fixtureFetch(url) });
  ctx.FETCH_TIMEOUT = 10;
  ctx.INTERCEPT_TIMEOUT = 2000;
  const p = ctx.fetchItems('covens', 'SkillGem');
  setTimeout(() => post({ __gc: true, url: gemUrl('Covens'), data: { lines: [{ name: 'late' }] } }), 80);
  assert.equal((await p).lines[0].name, 'late');
});

// ── logging ──────────────────────────────────────────────────────────────
function recorder() {
  const logs = [];
  return { logs, console: { log: (...a) => logs.push(a), warn() {}, error() {}, info() {} } };
}

test('debug logging is off by default and on with localStorage.gemcheckDebug', async () => {
  const off = recorder();
  await load({ console: off.console }).ctx.fetchExchange('covens', 'Fossil');
  assert.equal(off.logs.length, 0);
  const on = recorder();
  const ls = { getItem: k => (k === 'gemcheckDebug' ? '1' : null) };
  await load({ console: on.console, localStorage: ls }).ctx.fetchExchange('covens', 'Fossil');
  assert.ok(on.logs.length > 0);
  assert.equal(on.logs[0][0], '[GemCheck]');
});
