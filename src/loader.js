/* GemCheck – API fetch layer and data processing. */

function leagueFromUrl() {
  // PoE2 pages share the /economy/<league>/ shape but are not supported.
  if (location.pathname.startsWith('/poe2')) return 'Standard';
  const m = location.pathname.match(/\/economy\/([^/]+)\//);
  return m ? decodeURIComponent(m[1]) : 'Standard';
}

function getColor(baseName) {
  return GEM_COLORS[baseName] || 'u';
}

// Listings below this count are flagged as low-liquidity (price is unreliable).
var LOW_LISTING = 5;

// ─── API ──────────────────────────────────────────────────────────────────
var ITEM_API     = 'https://poe.ninja/api/data/itemoverview';
var CURR_API     = 'https://poe.ninja/api/data/currencyoverview';
var EXCHANGE_API = 'https://poe.ninja/poe1/api/economy/exchange/current/overview';
var STASH_API    = 'https://poe.ninja/poe1/api/economy/stash/current/item/overview';
var INDEX_STATE_API = 'https://poe.ninja/poe1/api/data/index-state';
var _caches = {}, _cacheTimes = {}, _cacheLeagues = {};
var CACHE_TTL = 10 * 60 * 1000;
var INTERCEPT_TIMEOUT = 8000;

function _setCache(key, data, league, now) {
  _caches[key] = data; _cacheTimes[key] = now; _cacheLeagues[key] = league;
}

// Relay messages from src/interceptor.js (MAIN world) into the cache.
// interceptor.js hooks window.fetch and posts matching responses here.
// Waiters for the SkillGem intercept fallback, keyed by league slug. Each
// fallback registers a fresh waiter, so a resolved intercept for one league
// can never satisfy a later wait for another league.
var _interceptWaiters = {}; // league → [resolve fn]
var _exchangeResolvers = {}; // type → resolve fn

window.addEventListener('message', function (e) {
  if (e.source !== window || e.origin !== location.origin) return;
  if (!e.data || !e.data.__gc) return;
  const data = e.data.data;
  const url  = e.data.url || '';
  // Only PoE1 responses (current /poe1/ paths or legacy /api/data/), never PoE2.
  if (url.indexOf('/poe2/') !== -1) return;
  if (url.indexOf('/poe1/') === -1 && url.indexOf('/api/') === -1) return;
  console.log('[GemCheck] intercepted:', url, '→ lines:', data && data.lines ? data.lines.length : 'no lines');
  if (!data || !data.lines || !data.lines.length) return;
  const league = leagueFromUrl();
  const now    = Date.now();
  const m = url.match(/[?&]type=([^&]+)/);
  if (url.indexOf('exchange/current/overview') !== -1) {
    const t = m ? m[1] : 'unknown';
    _setCache('exchange-' + t + '-' + league, data, league, now);
    if (_exchangeResolvers[t]) { _exchangeResolvers[t](data); delete _exchangeResolvers[t]; }
  } else {
    const t = m ? decodeURIComponent(m[1]) : 'SkillGem';
    _setCache(t + '-' + league, data, league, now);
    if (t !== 'SkillGem') return;
    const waiters = _interceptWaiters[league];
    if (waiters) { delete _interceptWaiters[league]; waiters.forEach(res => res(data)); }
  }
});

function _waitForIntercept(league) {
  const key = 'SkillGem-' + league;
  if (_caches[key] && _cacheLeagues[key] === league) return Promise.resolve(_caches[key]);
  let resolveFn, timer;
  const p = new Promise(res => { resolveFn = res; });
  (_interceptWaiters[league] = _interceptWaiters[league] || []).push(resolveFn);
  return Promise.race([
    p,
    new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(
      'No data from stash API. Make sure you are logged in to poe.ninja.'
    )), INTERCEPT_TIMEOUT); }),
  ]).finally(() => {
    clearTimeout(timer);
    const list = _interceptWaiters[league];
    if (list) {
      const i = list.indexOf(resolveFn);
      if (i !== -1) list.splice(i, 1);
      if (!list.length) delete _interceptWaiters[league];
    }
  });
}

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// poe.ninja URL slugs use suffixes for league variants; the API expects
// the full human-readable name, e.g. "keepershc" → "Hardcore Keepers"
function normalizeLeague(slug) {
  let name = slug.toLowerCase();
  let prefix = '';
  if (name.endsWith('hcssf') || name.endsWith('ssfhc')) {
    prefix = 'Hardcore SSF '; name = name.slice(0, -5);
  } else if (name.endsWith('ssf')) {
    prefix = 'SSF ';          name = name.slice(0, -3);
  } else if (name.endsWith('hc')) {
    prefix = 'Hardcore ';     name = name.slice(0, -2);
  }
  return prefix + cap(name);
}

// Authoritative slug → API league name mapping from poe.ninja's index-state.
// Fetched once per page load; failures fall back to normalizeLeague().
var _leagueNamesPromise = null;
function _loadLeagueNames() {
  if (!_leagueNamesPromise) {
    _leagueNamesPromise = (async () => {
      const map = {};
      try {
        const r = await fetch(INDEX_STATE_API, { credentials: 'include' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const data = await r.json();
        for (const l of [...(data.oldEconomyLeagues || []), ...(data.economyLeagues || [])]) {
          if (l && l.url && l.name) map[String(l.url).toLowerCase()] = l.name;
        }
      } catch (err) {
        console.warn('[GemCheck] index-state unavailable:', err.message);
        _leagueNamesPromise = null; // allow a retry later
      }
      return map;
    })();
  }
  return _leagueNamesPromise;
}

async function resolveLeagueName(slug) {
  const map = await _loadLeagueNames();
  return map[String(slug).toLowerCase()] || normalizeLeague(slug);
}

async function _leagueVariants(league) {
  const resolved = await resolveLeagueName(league);
  return [...new Set([resolved, normalizeLeague(league), cap(league)])];
}

function _fresh(key, league, now) {
  return _caches[key] && _cacheLeagues[key] === league && now - (_cacheTimes[key] || 0) < CACHE_TTL;
}

async function fetchItems(league, type) {
  const key = `${type}-${league}`;
  const now = Date.now();
  if (_fresh(key, league, now)) return _caches[key];

  const variants = (await _leagueVariants(league))
    .map(name => `${STASH_API}?league=${encodeURIComponent(name)}&type=${type}`);

  for (const url of variants) {
    console.log('[GemCheck] trying:', url);
    try {
      const r = await fetch(url, { credentials: 'include' });
      if (!r.ok) { console.warn('[GemCheck]', url, '→ HTTP', r.status); continue; }
      const data = await r.json();
      const lines = data.lines || [];
      console.log('[GemCheck]', url, '→ lines:', lines.length);
      if (lines.length > 0) {
        _setCache(key, data, league, now);
        return data;
      }
    } catch (err) {
      console.warn('[GemCheck] fetch error:', url, err.message);
    }
  }

  // For SkillGem: last resort — wait for page intercept (for this league only)
  if (type === 'SkillGem') {
    console.log('[GemCheck] all direct attempts empty – waiting for page intercept…');
    const data = await _waitForIntercept(league);
    _setCache(key, data, league, Date.now());
    return data;
  }

  throw new Error(`No data returned for ${type} / ${league}`);
}

async function fetchLifeforce(league) {
  const data = await fetchExchange(league, 'Currency');
  const lines = normalizeExchangeData(data).lines;
  const prices = {}, icons = {};
  for (const line of lines) {
    if (line.name.includes('Crystallised Lifeforce')) {
      prices[line.name] = line.primaryValue || 0;
      if (line.icon) icons[line.name] = line.icon;
    }
  }
  return { prices, icons };
}

async function fetchExchange(league, type) {
  const key = `exchange-${type}-${league}`;
  const now = Date.now();
  if (_fresh(key, league, now)) return _caches[key];
  const urls = (await _leagueVariants(league))
    .map(name => `${EXCHANGE_API}?league=${encodeURIComponent(name)}&type=${type}`);
  for (const url of urls) {
    console.log('[GemCheck] exchange trying:', url);
    try {
      const r = await fetch(url, { credentials: 'include' });
      if (!r.ok) { console.warn('[GemCheck] exchange', url, '→ HTTP', r.status); continue; }
      const data = await r.json();
      if ((data.lines || []).length > 0) {
        _setCache(key, data, league, now);
        return data;
      }
    } catch (err) { console.warn('[GemCheck] exchange fetch error:', err.message); }
  }

  // Exchange API unavailable — fall back to itemoverview
  console.warn('[GemCheck] exchange API unavailable, falling back to itemoverview for', type);
  return fetchItems(league, type);
}

async function fetchStash(league, type) {
  const key = `stash-${type}-${league}`;
  const now = Date.now();
  if (_fresh(key, league, now)) return _caches[key];
  const urls = (await _leagueVariants(league))
    .map(name => `${STASH_API}?league=${encodeURIComponent(name)}&type=${type}`);
  for (const url of urls) {
    console.log('[GemCheck] stash trying:', url);
    try {
      const r = await fetch(url, { credentials: 'include' });
      console.log('[GemCheck] stash response:', r.status, r.ok);
      if (!r.ok) continue;
      const data = await r.json();
      console.log('[GemCheck] stash lines:', (data.lines || []).length);
      if ((data.lines || []).length > 0) {
        _setCache(key, data, league, now);
        return data;
      }
    } catch (err) { console.warn('[GemCheck] stash fetch error:', err.message); }
  }
  throw new Error(`No stash data for ${type} / ${league}`);
}

// poe.ninja lists one line per link count / variant of a unique (e.g.
// Voidforge 6L, 5L and a plain line with links=null). A boss drops the plain
// item, so price it from the plain line: no `links` and no `variant`. If
// several plain lines remain, take the most listed; if none, the cheapest.
function plainUniquePrices(lines) {
  const byName = {};
  for (const l of lines) {
    const name = l && l.name;
    if (!name) continue;
    (byName[name] = byName[name] || []).push(l);
  }
  const out = {};
  for (const name of Object.keys(byName)) {
    const all = byName[name];
    const plain = all.filter(l => l.links == null && !l.variant);
    let pick;
    if (plain.length) {
      pick = plain.reduce((b, l) => ((l.listingCount || 0) > (b.listingCount || 0) ? l : b));
    } else {
      const priced = all.filter(l => (l.chaosValue || 0) > 0);
      pick = (priced.length ? priced : all).reduce((b, l) => ((l.chaosValue || 0) < (b.chaosValue || 0) ? l : b));
    }
    out[name] = pick.chaosValue || 0;
  }
  return out;
}

async function fetchBossPrices(league) {
  const itemTypes = ['UniqueWeapon', 'UniqueArmour', 'UniqueJewel', 'UniqueAccessory',
                     'UniqueFlask', 'UniqueMap'];
  const [itemResults, fragRaw, currRaw, invRaw, fjRaw] = await Promise.all([
    Promise.allSettled(itemTypes.map(t => fetchItems(league, t))),
    fetchExchange(league, 'Fragment').catch(() => ({ lines: [] })),
    fetchExchange(league, 'Currency').catch(() => ({ lines: [] })),
    fetchItems(league, 'Invitation').catch(() => ({ lines: [] })),
    fetchStash(league, 'ForbiddenJewel').catch(() => null),
  ]);
  const prices = {};
  for (const r of itemResults) {
    if (r.status !== 'fulfilled') continue;
    const picked = plainUniquePrices(r.value.lines || []);
    for (const name of Object.keys(picked)) {
      if (!(name in prices)) prices[name] = picked[name];
    }
  }
  // Fragment prices via exchange API
  for (const l of normalizeExchangeData(fragRaw).lines) {
    if (l.name && !(l.name in prices)) prices[l.name] = l.primaryValue || 0;
  }
  // Currency prices (exalted orbs, eldritch orbs, etc.) via exchange API
  for (const l of normalizeExchangeData(currRaw).lines) {
    if (l.name && !(l.name in prices)) prices[l.name] = l.primaryValue || 0;
  }
  // Invitation prices (Incandescent Invitation, Screaming Invitation, etc.)
  for (const l of (invRaw.lines || [])) {
    const name = l.name || '';
    if (name && !(name in prices)) prices[name] = l.chaosValue || 0;
  }
  // Log items not found to help validate drop data names
  const allNames = new Set(BOSS_DATA.flatMap(b => [
    ...(b.additionalDrops || []).map(d => d.name),
    ...['normal', 'uber'].flatMap(v => {
      const cfg = b[v]; if (!cfg) return [];
      return [
        ...cfg.entry.map(e => e.name),
        ...cfg.drops.map(d => d.name),
        ...(cfg.extraDrops || []).map(d => d.name),
      ];
    }),
  ]));
  for (const name of allNames) {
    if (!(name in prices)) console.log('[GemCheck] Boss item not found on poe.ninja:', name);
  }
  return { prices, forbidden: forbiddenEstimates(fjRaw) };
}

// Forbidden Flame/Flesh drop unidentified, and the UniqueJewel catch-all
// line is a mixed floor price. Price them from the per-passive estimate
// instead: the normal-pool mean for normal kills, the full-pool mean for
// Uber kills. The mean (not the median) because EV is linear: the average
// of a uniform pick is exactly the mean of the pool.
function forbiddenEstimates(raw) {
  if (!raw || !(raw.lines || []).length) return {};
  const fj = processFJewels(raw);
  const out = {};
  for (const [name, s] of [['Forbidden Flame', fj.flame], ['Forbidden Flesh', fj.flesh]]) {
    const normal = s.normal && s.normal.avgC > 0 ? s.normal.avgC : null;
    const uber = s.uber && s.uber.avgC > 0 ? s.uber.avgC : null;
    if (normal || uber) out[name] = { normal, uber };
  }
  return out;
}

function _dropKey(key) {
  delete _caches[key]; delete _cacheTimes[key]; delete _cacheLeagues[key];
}

// Clears every cache style for one type: fetchItems (`<type>-<league>`),
// fetchExchange (`exchange-<type>-<league>`), fetchStash (`stash-<type>-<league>`).
// Callers passing an already-prefixed type ('stash-ForbiddenJewel') still work.
function bustCache(league, type) {
  _dropKey(`${type}-${league}`);
  _dropKey(`exchange-${type}-${league}`);
  _dropKey(`stash-${type}-${league}`);
}

// Clears every cached response for a league (used by Refresh).
function bustLeague(league) {
  for (const key of Object.keys(_caches)) {
    if (_cacheLeagues[key] === league) _dropKey(key);
  }
}

// ─── Data Processing ──────────────────────────────────────────────────────

// Binomial coefficient C(n, k) as a float (exact for the small pools here).
function _choose(n, k) {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1);
  return r;
}

// Market metadata shared by every gem/variant object.
function _gemMarket(line) {
  const listingCount = line ? (line.listingCount ?? line.count ?? 0) : 0;
  return {
    listingCount,
    lowLiquidity: !!line && listingCount < LOW_LISTING,
    trend:       line && line.sparkLine && line.sparkLine.totalChange != null ? line.sparkLine.totalChange : null,
    divine:      line && line.divineValue != null ? line.divineValue : null,
    tradeFilter: (line && line.tradeFilter) || null,
    detailsId:   (line && line.detailsId) || null,
  };
}

function processGems(apiData, topN = 5, gemLQ = { level: 1, quality: 0 }) {
  const allLines = (apiData.lines || []).filter(g => !g.corrupted);
  const lines = allLines.filter(g => g.gemLevel === gemLQ.level && (g.gemQuality ?? 0) === gemLQ.quality);

  // Build cheapest price lookup from API: transfig name → entry
  const priceMap = {};
  lines.forEach(gem => {
    if (!priceMap[gem.name] || gem.chaosValue < priceMap[gem.name].sellPrice) {
      priceMap[gem.name] = {
        sellPrice: gem.chaosValue,
        count: gem.count || 0,
        icon: gem.icon || '',
        line: gem,
      };
    }
  });
  console.log('[GemCheck] API lines:', lines.length, '| priceMap entries:', Object.keys(priceMap).length);

  function gemObj(name) {
    const p = priceMap[name];
    return {
      name,
      sellPrice: p ? p.sellPrice : 0,
      count:     p ? p.count : 0,
      icon:      p ? p.icon : '',
      ..._gemMarket(p && p.line),
    };
  }

  // ── Build per-base-gem entries from the authoritative static list ──────
  // Pool sizes and variant counts come from TRANSFIG_GEMS, not the API.
  // Gems with no API listing still occupy a pool slot (sellPrice = 0).
  const gemEntries = [];
  for (const [c, names] of Object.entries(TRANSFIG_GEMS)) {
    // Group by base name
    const byBase = {};
    names.forEach(name => {
      if (name.endsWith('of Trarthus')) return; // Trathan gems — different mechanic
      const i = name.lastIndexOf(' of ');
      const baseName = name.slice(0, i);
      if (!byBase[baseName]) byBase[baseName] = [];
      byBase[baseName].push({ ...gemObj(name), baseName, listed: !!priceMap[name] });
    });

    for (const [baseName, variants] of Object.entries(byBase)) {
      const n = variants.length;
      const ev = Math.max(...variants.map(v => v.sellPrice));
      const sorted = variants.map(v => ({ ...v, prob: 1 / n }))
                             .sort((a, b) => b.sellPrice - a.sellPrice);
      sorted.forEach((v, i) => { v.best = i === 0 && v.sellPrice > 0; });
      gemEntries.push({ baseName, color: c, variants: sorted, ev, variantCount: n });
    }
  }

  // Divine Font: insert a normal gem, get offered FONT_DRAWS *distinct*
  // transfigured gems of that colour (uniform, without replacement), pick the best.
  // Pool size = full static count (unlisted gems occupy slots at price 0).
  // For the pool sorted descending (i=0 most expensive):
  //   P(gem i is the best of k) = C(n-1-i, k-1) / C(n, k),  P(gem offered) = k/n.
  const FONT_DRAWS = 3;
  const colorStats = {};

  for (const c of ['r', 'g', 'b']) {
    const poolGems = (TRANSFIG_GEMS[c] || []).filter(name => !name.endsWith('of Trarthus')).map(gemObj);
    const n = poolGems.length;
    const k = Math.min(FONT_DRAWS, n);
    const sorted = [...poolGems].sort((a, b) => b.sellPrice - a.sellPrice);
    const total = _choose(n, k);
    const hitProb = n > 0 ? k / n : 0;

    let poolEv = 0;
    if (total > 0) sorted.forEach((g, i) => { poolEv += g.sellPrice * _choose(n - 1 - i, k - 1) / total; });

    colorStats[c] = {
      color: c,
      poolSize: n,
      poolEv,
      hitProb,
      // Only show bingo gems that have a price listing
      bingo: sorted.filter(g => g.sellPrice > 0).slice(0, topN).map(g => ({ ...g, prob: hitProb })),
    };
  }

  // Combined specific gem picks across all colors, sorted by EV descending
  const gemPicks = gemEntries.sort((a, b) => b.ev - a.ev);
  const totalTransfig = Object.values(TRANSFIG_GEMS).reduce((s, a) => s + a.length, 0);

  return { colorStats, gemPicks, totalLines: lines.length, totalTransfig };
}

// ─── Harvest Processing ───────────────────────────────────────────────────

// The exchange API returns {items: [{id,name,image,...}], lines: [{id,primaryValue,...}]}
// Merge them into {lines: [{name,icon,primaryValue}]} for uniform processing.
function normalizeExchangeData(data) {
  if (!data) return { lines: [] };
  const meta = {};
  for (const item of (data.items || [])) {
    if (item.id)   meta[item.id]   = item;
    if (item.name) meta[item.name] = item;
  }
  const mkIcon = m => m.icon || (m.image ? 'https://web.poecdn.com' + m.image : '');
  // If lines already have name, enrich with icons from items but keep other fields
  if (data.lines && data.lines.length && data.lines[0].name) {
    return {
      lines: data.lines.map(line => {
        const m = meta[line.id] || meta[line.name] || {};
        return { ...line, icon: line.icon || mkIcon(m) };
      }),
    };
  }
  const lines = (data.lines || []).map(line => {
    const m = meta[line.id] || {};
    return {
      name:         m.name  || '',
      icon:         mkIcon(m),
      primaryValue: line.primaryValue,
      volume:       line.volumePrimaryValue || 0,
      volumePrimaryValue: line.volumePrimaryValue,
      detailsId:    m.detailsId || null,
    };
  }).filter(l => l.name);
  return { lines };
}

// Liquidity for an exchange/stash line: stash lines carry listingCount;
// exchange lines only carry volume, flagged low only when known and 0.
function _harvestMarket(l) {
  if (l.listingCount != null) return { listingCount: l.listingCount, lowLiquidity: l.listingCount < LOW_LISTING };
  const vol = l.volumePrimaryValue;
  if (vol != null) return { listingCount: vol, lowLiquidity: vol === 0 };
  return { listingCount: null, lowLiquidity: false };
}

// Harvest swap turns an item into a DIFFERENT item of the same group.
// For item i: swapEv_i = Σ_{j≠i} p_j/(1−p_i) · price_j,
//             swapGain_i = swapEv_i − craftCost − price_i.
// Mutates items (adds swapEv/swapGain/swap); returns summary fields.
function _applySwap(items, craftCost) {
  const total = items.reduce((s, i) => s + i.prob * i.price, 0);
  let netEv = -Infinity;
  for (const it of items) {
    const rest = 1 - it.prob;
    it.swapEv   = rest > 1e-12 ? (total - it.prob * it.price) / rest : 0;
    it.swapGain = it.swapEv - craftCost - it.price;
    it.swap     = rest > 1e-12 && it.swapGain > 0;
    if (rest > 1e-12 && it.swapGain > netEv) netEv = it.swapGain;
  }
  if (netEv === -Infinity) netEv = items.length ? -craftCost : 0;
  return { poolEv: total, netEv, anySwap: items.some(i => i.swap) };
}

function processHarvest(rawData, lfData, cfg) {
  const data = cfg.useExchange ? normalizeExchangeData(rawData) : rawData;
  const lines = (data.lines || []).filter(l => !l.corrupted);
  const lfPrice = ((lfData && lfData.prices) || lfData || {})[cfg.lifeforce] || 0;
  const craftCost = cfg.cost * lfPrice;
  const isExchange = lines.length > 0 && lines[0].primaryValue != null;

  const raw = lines
    .map(l => ({
      name:   l.name || '',
      price:  l.primaryValue ?? l.chaosValue ?? 0,
      icon:   l.icon || '',
      volume: l.volume || 0,
      ..._harvestMarket(l),
    }))
    .filter(l => l.name && !(cfg.exclude && cfg.exclude.has(l.name)) && (!cfg.nameFilter || cfg.nameFilter(l.name)))
    .map(l => ({ ...l, icon: (lfData && lfData.icons && lfData.icons[l.name]) || l.icon }));

  if (!raw.length) return null;

  // Use baked-in observed weights if provided; otherwise derive from volume/price ratio.
  let probs;
  let unweighted = [], missingWeighted = [];
  if (cfg.weights) {
    const present = new Set(raw.map(l => l.name));
    unweighted = raw.filter(l => !(l.name in cfg.weights)).map(l => l.name);
    missingWeighted = Object.keys(cfg.weights).filter(n => !present.has(n));
    const wTotal = raw.reduce((s, l) => s + (cfg.weights[l.name] || 0), 0);
    probs = raw.map(l => wTotal > 0 ? (cfg.weights[l.name] || 0) / wTotal : 1 / raw.length);
  } else {
    const vw = raw.map(l => l.price > 0 && l.volume > 0 ? l.volume / l.price : 0);
    const vTotal = vw.reduce((s, w) => s + w, 0);
    probs = vTotal > 0 ? vw.map(w => w / vTotal) : raw.map(() => 1 / raw.length);
  }
  const items = raw
    .map((l, i) => ({ ...l, prob: probs[i] }))
    .sort((a, b) => b.price - a.price);

  const { poolEv, netEv, anySwap } = _applySwap(items, craftCost);
  const craftThresh = poolEv - craftCost; // deprecated: ignores that swap excludes the input

  return { items, poolEv, craftCost, craftThresh, netEv, anySwap, lfPrice, lfName: cfg.lifeforce,
           poolSize: items.length, isExchange, showProb: !!cfg.showProb, lfCount: cfg.cost,
           unweighted, missingWeighted };
}

function processEssences(rawData, lfData) {
  const data = normalizeExchangeData(rawData);
  const lines = (data.lines || []).filter(l => !l.corrupted);
  const lfPrice = ((lfData && lfData.prices) || lfData || {})['Primal Crystallised Lifeforce'] || 0;
  const craftCost = 30 * lfPrice;

  const byTier = {};
  for (const line of lines) {
    const name = line.name || '';
    const m = name.match(/^(\w+)\s+Essence/);
    if (!m) continue;
    const tier = m[1];
    if (!HIGH_ESSENCE_TIERS.has(tier)) continue;
    if (!byTier[tier]) byTier[tier] = [];
    byTier[tier].push({ name, price: line.primaryValue ?? line.chaosValue ?? 0,
      icon: (lfData && lfData.icons && lfData.icons[name]) || line.icon || '',
      volume: line.volume || 0, ..._harvestMarket(line) });
  }

  return Object.entries(byTier).map(([tier, items]) => {
    items.sort((a, b) => b.price - a.price);
    items.forEach(i => { i.prob = 1 / items.length; });
    const { poolEv, netEv, anySwap } = _applySwap(items, craftCost);
    const craftThresh = poolEv - craftCost;
    return { tier, items, poolEv, craftCost, craftThresh, netEv, anySwap, lfPrice, poolSize: items.length };
  }).sort((a, b) => b.poolEv - a.poolEv);
}

function processBoss(boss, version, priceData) {
  const { prices } = priceData;
  const forbidden = priceData.forbidden || {};
  const cfg = boss[version];
  if (!cfg) return null;
  // Uniques are priced from their plain line (see plainUniquePrices);
  // Forbidden jewels from the per-passive estimate (see forbiddenEstimates).
  function itemPrice(d) {
    const est = forbidden[d.name] && forbidden[d.name][version];
    if (est > 0) return { price: est, est: true };
    return { price: prices[d.name] ?? 0, est: false };
  }
  const uncounted = [];
  function mark(d) {
    const { price, est } = itemPrice(d);
    const counted = d.rate != null && price > 0;
    if (!counted) uncounted.push({ name: d.name, reason: d.rate == null ? 'no-rate' : 'no-price' });
    return est ? { ...d, price, counted, est } : { ...d, price, counted };
  }
  const ev = list => list.reduce((s, d) => s + (d.counted ? d.rate * d.price : 0), 0);
  const entryItems      = cfg.entry.map(e => {
    const unit = prices[e.name] || 0;
    // An unpriced entry item would silently count as 0c and overstate net EV.
    if (!(unit > 0)) uncounted.push({ name: e.name, reason: 'entry-no-price' });
    return { ...e, price: unit * e.qty, counted: unit > 0 };
  });
  const entryCost       = entryItems.reduce((s, e) => s + e.price, 0);
  const drops           = cfg.drops.map(mark);
  const extraDrops      = (cfg.extraDrops || []).map(mark);
  const additionalDrops = (boss.additionalDrops || []).map(mark);
  const dropEv = ev(drops) + ev(extraDrops) + ev(additionalDrops);
  const netEv  = dropEv - entryCost;
  return { drops, extraDrops, additionalDrops, entryItems, entryCost, dropEv, netEv, uncounted };
}

function processFJewels(apiData) {
  const raw = (apiData.lines || []);
  console.log('[GemCheck] processFJewels raw lines:', raw.length);
  if (raw.length) {
    console.log('[GemCheck] sample line:', JSON.stringify(raw[0]));
  }

  // Detect field orientation: name=jewel/variant=passive  OR  name=passive/variant=jewel
  const nameIsJewel = raw.some(l => l.name === 'Forbidden Flame' || l.name === 'Forbidden Flesh');
  const variantIsJewel = !nameIsJewel && raw.some(l => l.variant === 'Forbidden Flame' || l.variant === 'Forbidden Flesh');
  console.log('[GemCheck] nameIsJewel:', nameIsJewel, 'variantIsJewel:', variantIsJewel);

  // Reliquarian notables can't roll on Forbidden jewels (3.28).
  const lines = raw.filter(l => !l.corrupted && !(l.metadata && l.metadata.ascendancy === 'Reliquarian'));
  function getJewel(l) { return nameIsJewel ? l.name : (variantIsJewel ? l.variant : l.name); }
  function getPassive(l) { return nameIsJewel ? l.variant : (variantIsJewel ? l.name : l.variant); }

  // Estimated value of an unidentified jewel: every passive in the pool is
  // assumed equally likely (no data on the real weights), so it is the plain
  // mean over the priced passives. Median too, since a few huge passives pull
  // the mean up. `priced`/`total` let the UI say "34 of 40 priced".
  function stats(items) {
    if (!items.length) return null;
    const priced = items.filter(l => (l.divineValue || 0) > 0);
    if (!priced.length) return null;
    const prices = priced.map(l => l.divineValue).sort((a, b) => a - b);
    const n = prices.length;
    const avg = prices.reduce((s, p) => s + p, 0) / n;
    const median = n % 2 ? prices[(n - 1) / 2] : (prices[n / 2 - 1] + prices[n / 2]) / 2;
    const sigma = Math.sqrt(prices.reduce((s, p) => s + (p - avg) ** 2, 0) / n);
    const avgC = priced.reduce((s, l) => s + (l.chaosValue || 0), 0) / n;
    return { count: items.length, priced: n, total: items.length,
             avg, median, sigma, avgC, min: prices[0], max: prices[n - 1] };
  }
  function both(jewel) {
    const all = lines.filter(l => getJewel(l) === jewel);
    // The 7 HIDDEN_ASCENDANCIES passives drop only from the Uber boss
    // (Flame: Uber Searing Exarch, Flesh: Uber Eater of Worlds).
    const normal = all.filter(l => !HIDDEN_ASCENDANCIES.has(getPassive(l)));
    const sorted = [...all].sort((a, b) => (b.divineValue || 0) - (a.divineValue || 0));
    if (sorted.length) {
      console.log(`[GemCheck] ${jewel} most expensive:`, getPassive(sorted[0]), sorted[0].divineValue + ' div');
      console.log(`[GemCheck] ${jewel} cheapest:`, getPassive(sorted[sorted.length - 1]), sorted[sorted.length - 1].divineValue + ' div');
    }
    return { normal: stats(normal), uber: stats(all) };
  }
  return { flame: both('Forbidden Flame'), flesh: both('Forbidden Flesh') };
}
