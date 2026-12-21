/* global MutationObserver */
(function () {
  'use strict';

  // Content scripts are injected on every poe.ninja page (so client-side
  // navigation from e.g. the home page still works); the panel itself is only
  // shown on supported PoE1 economy pages.
  function tabFromUrl() {
    const p = location.pathname;
    if (!p.includes('/economy/') || p.startsWith('/poe2')) return null;
    if (p.includes('skill-gems'))    return 'gems';
    if (p.includes('delirium-orbs')) return 'delirium';
    if (p.includes('currency')) return 'catalysts';
    if (p.includes('essences'))      return 'essences';
    // Astrolabes page: no panel — the tab is hidden (see HARVEST_TABS in data.js).
    if (p.includes('forbidden-jewels')) return 'fjewels';
    if (p.includes('fragments'))        return 'bosses';
    if (p.includes('invitations'))      return 'bosses';
    return null;
  }

  // ─── Data tables live in src/data.js ─────────────────────────────────────
  // GEM_COLORS · TRANSFIG_GEMS · HARVEST_TABS · BOSS_DATA · HIGH_ESSENCE_TIERS
  // COLOR_META · HIDDEN_ASCENDANCIES · TAB_API_HINT

  // ─── Pure formatting helpers (covered by tests/ui-helpers.test.js) ─────────
  const MINUS = '\u2212';

  // Chaos amount: "98c", "2.3c", "0.04c", "1.4kc"
  function fmtC(v) {
    if (v == null || !isFinite(v)) return '\u2014';
    const a = Math.abs(v);
    const sign = v < 0 ? MINUS : '';
    if (a >= 1000) return sign + (a / 1000).toFixed(1) + 'kc';
    if (a >= 100)  return sign + Math.round(a) + 'c';
    if (a > 0 && a < 0.1) return sign + a.toFixed(2) + 'c';
    return sign + a.toFixed(1) + 'c';
  }

  // Signed chaos amount with a real minus sign: "+1.2c" / "−368c"
  function fmtSigned(v) {
    if (v == null || !isFinite(v)) return '\u2014';
    return (v >= 0 ? '+' : MINUS) + fmtC(Math.abs(v));
  }

  // Divines: "26.5 div", "768 div", "0.06 div"
  function fmtD(d) {
    if (d == null || !isFinite(d)) return '\u2014';
    const a = Math.abs(d);
    const s = a >= 100 ? String(Math.round(d)) : a >= 1 ? d.toFixed(1) : d.toFixed(2);
    return s + '\u00a0div';
  }

  function pct(p) { return (p * 100).toFixed(1) + '%'; }

  // 7-day change in percent (poe.ninja sparkLine.totalChange): "▲ 19%"
  function fmtTrend(t) {
    if (t == null || !isFinite(t)) return '';
    const r = Math.round(t);
    if (r > 0) return '\u25B2\u00a0' + r + '%';
    if (r < 0) return '\u25BC\u00a0' + Math.abs(r) + '%';
    return '\u2013\u00a00%';
  }

  // "1 of 29" for a 3/88 chance
  function oneIn(p) {
    if (!(p > 0)) return null;
    return Math.max(1, Math.round(1 / p));
  }

  function shortLifeforce(name) {
    return String(name || 'Lifeforce').replace(/\s*Crystallised\s+/, ' ');
  }

  // Trade-site search for a gem line, built from poe.ninja's tradeFilter.
  // Pins the level poe.ninja priced at and leaves out corrupted gems, the same
  // gems GemCheck prices. SSF leagues have no trade, so no link there.
  function tradeUrl(leagueName, tradeFilter) {
    if (!leagueName || /\bSSF\b/i.test(leagueName)) return null;
    if (!tradeFilter || typeof tradeFilter !== 'object' || !tradeFilter.query || typeof tradeFilter.query !== 'object') return null;
    let query;
    try { query = JSON.parse(JSON.stringify(tradeFilter.query)); } catch (e) { return null; }
    if (!query.type) return null;
    query.filters = query.filters || {};
    query.filters.misc_filters = query.filters.misc_filters || {};
    const mf = query.filters.misc_filters.filters = query.filters.misc_filters.filters || {};
    if (mf.gem_level && mf.gem_level.min != null && mf.gem_level.max == null) mf.gem_level.max = mf.gem_level.min;
    if (!mf.quality) mf.quality = { max: 0 };  // poe.ninja omits quality for 0% gems
    if (!mf.corrupted) mf.corrupted = { option: 'false' };
    if (!query.status) query.status = { option: 'online' };
    const q = { query, sort: { price: 'asc' } };
    return 'https://www.pathofexile.com/trade/search/' + encodeURIComponent(leagueName)
      + '?q=' + encodeURIComponent(JSON.stringify(q));
  }

  function ninjaGemUrl(slug, detailsId) {
    if (!slug || !detailsId) return null;
    return 'https://poe.ninja/poe1/economy/' + encodeURIComponent(slug) + '/skill-gems/' + encodeURIComponent(detailsId);
  }

  // Loader errors → one plain sentence that says what to do next.
  function friendlyError(err) {
    const m = String((err && err.message) || err || '');
    const h = m.match(/HTTP (\d{3})/);
    if (h) return `poe.ninja isn\u2019t answering right now (error ${h[1]}). Try again in a minute.`;
    if (/logged in|No data from stash/i.test(m)) return 'poe.ninja sent no prices. Sign in to poe.ninja, then press Refresh.';
    if (/No data returned|No stash data/i.test(m)) return 'poe.ninja has no prices for this league yet.';
    return 'Couldn\u2019t load prices. Press Refresh to try again.';
  }

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const THEMES = { exalted: 'Exalted', vaal: 'Vaal' };
  function otherTheme(t) { return t === 'vaal' ? 'exalted' : 'vaal'; }

  // Test hook: tests load this file in a vm with __GC_TEST__ defined and get
  // the pure helpers without touching the DOM.
  if (typeof __GC_TEST__ === 'object' && __GC_TEST__) {
    Object.assign(__GC_TEST__, { fmtC, fmtSigned, fmtD, fmtTrend, oneIn, shortLifeforce, tradeUrl, ninjaGemUrl, friendlyError, escHtml, otherTheme });
    return;
  }

  // ─── Preferences (chrome.storage.local; never poe.ninja's localStorage) ────
  const PREFS_KEY = 'gemcheckPrefs';
  let prefsCache = null;
  let prefsTimer = 0;
  let prefsRead = false;   // true once storage answered; never write before
  let prefsDirty = false;

  function storageArea() {
    try {
      return (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local) || null;
    } catch (e) { return null; }
  }
  function readLastError() {
    try { return typeof chrome !== 'undefined' && chrome.runtime ? chrome.runtime.lastError : null; } catch (e) { return null; }
  }

  function loadPrefs() {
    if (prefsCache) return Promise.resolve(prefsCache);
    return new Promise(resolve => {
      let done = false;
      const finish = v => {
        if (done) return;
        done = true;
        prefsCache = v && typeof v === 'object' ? v : {};
        resolve(prefsCache);
      };
      // The real read; if it comes after the timeout, merge changes made
      // since then on top of it instead of overwriting the stored prefs.
      const arrive = v => {
        readLastError();
        const stored = v && typeof v === 'object' ? v : {};
        if (done) prefsCache = Object.assign({}, stored, prefsCache || {});
        prefsRead = true;
        finish(stored);
        if (prefsDirty) flushPrefs();
      };
      const area = storageArea();
      if (!area) { prefsRead = true; finish({}); return; }
      setTimeout(() => finish({}), 800);  // never hold the panel back
      try {
        area.get(PREFS_KEY, res => arrive(res && res[PREFS_KEY]));
      } catch (e) { finish({}); }
    });
  }

  function flushPrefs() {
    clearTimeout(prefsTimer);
    prefsTimer = setTimeout(() => {
      const area = storageArea();
      if (!area || !prefsRead) return;
      prefsDirty = false;
      try { area.set({ [PREFS_KEY]: prefsCache }, () => { readLastError(); }); } catch (e) { /* extension reloaded */ }
    }, 250);
  }

  function savePrefs(patch) {
    prefsCache = Object.assign(prefsCache || {}, patch);
    prefsDirty = true;
    if (prefsRead) flushPrefs();  // otherwise written once the read arrives
  }


  // ─── CSS (Shadow DOM) ─────────────────────────────────────────────────────
  // Every colour is a --gc-* token on #panel; the two themes only swap tokens.
  const CSS = `
    :host { all: initial; }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    #panel {
      --gc-page: #0a0e16; --gc-surface: #10161f; --gc-text: #e7eaf0; --gc-text-2: #9aa3b2; --gc-line: #263041;
      --gc-accent: #e9b64f; --gc-pos: #4fc48b; --gc-neg: #f27a6e; --gc-gem-b: #6aa7ff;
      --gc-gem-r: var(--gc-neg); --gc-gem-g: var(--gc-pos);
      font: 13px/1.4 system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      color: var(--gc-text);
      background: var(--gc-surface);
      border: 1px solid var(--gc-line);
      border-radius: 12px;
      width: 460px;
      max-height: 88vh;
      display: flex;
      flex-direction: column;
      box-shadow: 0 18px 40px rgba(0,0,0,.45), 0 0 0 1px rgba(0,0,0,.3);
      overflow: hidden;
      position: relative;
      scrollbar-color: var(--gc-line) transparent;
    }
    #panel[data-theme="vaal"] {
      --gc-page: #0e0b09; --gc-surface: #16110e; --gc-text: #ede3d1; --gc-text-2: #a99b87; --gc-line: #322920;
      --gc-accent: #f2894a; --gc-pos: #a3c860; --gc-neg: #ee6a86; --gc-gem-b: #78a8ec;
    }
    #panel:focus { outline: none; }
    button, select, a { font: inherit; color: inherit; }
    :focus-visible { outline: 2px solid var(--gc-accent); outline-offset: 2px; }
    .num { font-variant-numeric: tabular-nums; }
    .pos { color: var(--gc-pos); }
    .neg { color: var(--gc-neg); }
    .hl  { color: var(--gc-accent); }
    .sub { font-size: 12px; color: var(--gc-text-2); }

    /* ── Header ── */
    #hdr {
      display: flex; align-items: center; gap: 8px;
      padding: 8px 8px 8px 12px;
      border-bottom: 1px solid var(--gc-line);
      cursor: grab; user-select: none; flex-shrink: 0;
    }
    #hdr:active { cursor: grabbing; }
    #logo { display: block; flex-shrink: 0; }
    #title { font-size: 14px; font-weight: 650; white-space: nowrap; }
    #league-badge {
      font-size: 12px; color: var(--gc-text-2);
      border: 1px solid var(--gc-line); border-radius: 999px; padding: 0 8px;
      min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .sp { flex: 1; }
    .ib {
      appearance: none; background: none; border: 0; cursor: pointer;
      height: 26px; min-width: 26px; padding: 0 6px; border-radius: 6px;
      display: inline-flex; align-items: center; justify-content: center; gap: 5px;
      color: var(--gc-text-2); font-size: 12px; white-space: nowrap;
    }
    .ib:hover { background: var(--gc-line); color: var(--gc-text); }
    .ib svg { display: block; flex-shrink: 0; }

    /* ── Tabs ── */
    #tabs {
      display: flex; gap: 2px; padding: 0 6px;
      border-bottom: 1px solid var(--gc-line);
      overflow-x: auto; scrollbar-width: none; flex-shrink: 0;
    }
    #tabs::-webkit-scrollbar { display: none; }
    .tab {
      appearance: none; background: none; border: 0; border-bottom: 2px solid transparent;
      padding: 8px 6px 6px; font-size: 12px; color: var(--gc-text-2);
      cursor: pointer; white-space: nowrap; user-select: none;
    }
    .tab:hover { color: var(--gc-text); }
    .tab.active { color: var(--gc-text); border-bottom-color: var(--gc-accent); font-weight: 600; }
    .tab:focus-visible { outline-offset: -2px; }

    /* ── Controls (Gems) ── */
    #ctrl {
      display: flex; align-items: center; gap: 14px; flex-wrap: wrap;
      padding: 8px 14px; border-bottom: 1px solid var(--gc-line);
      font-size: 12px; color: var(--gc-text-2); flex-shrink: 0;
    }
    .ctl { display: flex; align-items: center; gap: 6px; }
    select {
      background: var(--gc-page); color: var(--gc-text);
      border: 1px solid var(--gc-text-2); border-radius: 6px;
      padding: 2px 6px; font-size: 12px; cursor: pointer;
    }
    select:focus-visible { outline-offset: 1px; }

    /* ── Body ── */
    #body { overflow-y: auto; flex: 1; min-height: 0; }
    #body.wide { display: grid; grid-template-columns: 1fr 1fr; align-content: start; }
    #body.wide > .full { grid-column: 1 / -1; }
    #body.wide > .half:nth-child(odd of .half) { border-right: 1px solid var(--gc-line); }
    .sec { padding: 12px 14px; border-bottom: 1px solid var(--gc-line); min-width: 0; }
    .empty { padding: 24px 14px; text-align: center; color: var(--gc-text-2); font-size: 12px; }

    /* ── Verdict ── */
    .vline { display: flex; align-items: baseline; justify-content: space-between; gap: 4px 10px; flex-wrap: wrap; }
    .vlabel { color: var(--gc-text-2); }
    .vval { font-size: 14px; font-weight: 650; display: flex; align-items: center; gap: 6px; }
    .vtitle { font-size: 14px; font-weight: 650; }
    .sep { color: var(--gc-text-2); font-weight: 400; }
    .kicker { font-size: 12px; font-weight: 600; color: var(--gc-text-2); margin-bottom: 3px; }
    .verdict .sub { margin-top: 3px; }
    .note { font-size: 12px; color: var(--gc-text-2); margin-top: 6px; }

    /* ── Colour rows ── */
    .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; display: inline-block; background: var(--c); }
    .dot.lg { width: 10px; height: 10px; }
    .crow {
      appearance: none; background: none; border: 0; cursor: pointer; text-align: left;
      display: grid; grid-template-columns: 10px 46px 62px 1fr 56px; align-items: center; gap: 8px;
      width: calc(100% + 16px); padding: 5px 8px; margin: 0 -8px; border-radius: 6px;
    }
    .crow:hover { background: color-mix(in srgb, var(--gc-line) 55%, transparent); }
    .crow.sel { background: var(--gc-line); }
    .crow.sel .cname, .crow.sel .cval { font-weight: 650; }
    .cname { font-size: 13px; }
    .cn { font-size: 12px; color: var(--gc-text-2); }
    .bar { height: 6px; border-radius: 3px; background: var(--gc-line); overflow: hidden; }
    .crow.sel .bar { background: var(--gc-surface); }
    .bar i { display: block; height: 100%; border-radius: 3px; background: var(--c); }
    .cval { text-align: right; font-size: 13px; }

    /* ── Section heads ── */
    .shd { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    .shd .sub { font-weight: 400; text-align: right; }

    /* ── Item rows (gems, harvest) ── */
    .grow, .hrow { display: flex; align-items: center; gap: 8px; padding: 3px 0; min-height: 28px; }
    .gi { width: 20px; height: 20px; flex-shrink: 0; object-fit: contain; display: block; }
    .gn {
      flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      color: var(--gc-text); text-decoration: none;
    }
    a.gn:hover { text-decoration: underline; text-underline-offset: 2px; }
    a.gn:focus-visible { outline-offset: 0; }
    .gp { font-weight: 600; min-width: 52px; text-align: right; white-space: nowrap; }
    .tr { font-size: 12px; min-width: 46px; text-align: right; white-space: nowrap; color: var(--gc-text-2); }
    .liq { font-size: 12px; color: var(--gc-text-2); white-space: nowrap; flex-shrink: 0; }
    .tag { font-size: 12px; color: var(--gc-text-2); white-space: nowrap; flex-shrink: 0; }
    .dim .gn, .dim .gp { color: var(--gc-text-2); font-weight: 400; }
    .dim .gi { opacity: .55; }

    /* ── Specific roll ── */
    .pick { padding: 2px 0 6px; }
    .vers { padding-left: 44px; }
    .vrow { display: flex; align-items: baseline; gap: 8px; font-size: 12px; padding: 1px 0; color: var(--gc-text-2); }
    .vrow .gn { color: inherit; }
    .vrow .vp { white-space: nowrap; text-align: right; min-width: 52px; }
    .vrow.best { color: var(--gc-text); font-weight: 600; }
    .vrow.best .gn::before { content: '\\2605\\00a0'; color: var(--gc-accent); }

    /* ── Harvest ── */
    .ind { font-size: 12px; min-width: 56px; white-space: nowrap; flex-shrink: 0; }
    .ind.keep { color: var(--gc-text-2); }
    .ind.swap { color: var(--gc-pos); font-weight: 600; }
    .ch { font-size: 12px; color: var(--gc-text-2); min-width: 44px; text-align: right; white-space: nowrap; }
    .gain { font-size: 12px; min-width: 50px; text-align: right; white-space: nowrap; font-weight: 600; }
    .hhd { min-height: 0; padding: 0 0 4px; font-size: 12px; color: var(--gc-text-2); }
    .hhd .gp, .hhd .gain { font-weight: 400; color: var(--gc-text-2); font-size: 12px; }
    .hhd .gi { height: 0; }

    /* ── Forbidden ── */
    .tbl { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    .tbl th { text-align: right; font-weight: 400; color: var(--gc-text-2); padding: 2px 0 4px 10px; white-space: nowrap; }
    .tbl td { text-align: right; padding: 3px 0 3px 10px; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .tbl th:first-child, .tbl td:first-child { text-align: left; padding-left: 0; }
    .tbl td:first-child { white-space: normal; }
    [title].help { cursor: help; text-decoration: underline dotted; text-underline-offset: 3px; }

    /* ── Bosses ── */
    .btbl { padding-top: 6px; padding-bottom: 6px; }
    .bintro { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .bmodes { display: inline-flex; border: 1px solid var(--gc-line); border-radius: 6px; padding: 2px; flex-shrink: 0; }
    .bmode {
      appearance: none; background: none; border: 0; cursor: pointer; border-radius: 4px;
      padding: 3px 12px; font-size: 12px; font-weight: 600; color: var(--gc-text-2);
    }
    .bmode:hover { color: var(--gc-text); }
    .bmode.on { background: var(--gc-line); color: var(--gc-text); }
    .bhead, .brow { display: grid; grid-template-columns: 14px 1fr 72px 80px; align-items: center; gap: 8px; }
    .bent { font-weight: 400; color: var(--gc-text-2); }
    .bitem.none .bname { color: var(--gc-text-2); font-weight: 400; }
    .bhead { padding: 0 8px 4px; margin: 0 -8px; border-bottom: 1px solid var(--gc-line); }
    .bsort {
      appearance: none; background: none; border: 0; cursor: pointer; padding: 2px 0;
      font-size: 12px; color: var(--gc-text-2); text-align: right; white-space: nowrap;
    }
    .bsort.bh-name { grid-column: 2; text-align: left; }
    .bsort:hover, .bsort.on { color: var(--gc-text); }
    .bsort.on { font-weight: 600; }
    .bitem { border-bottom: 1px solid var(--gc-line); }
    .bitem:last-child { border-bottom: 0; }
    .brow {
      appearance: none; background: none; border: 0; cursor: pointer; text-align: left;
      width: calc(100% + 16px); padding: 5px 8px; margin: 0 -8px; border-radius: 6px;
    }
    .brow:hover { background: color-mix(in srgb, var(--gc-line) 55%, transparent); }
    .bname { font-size: 13px; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bc { display: flex; flex-direction: column; align-items: flex-end; font-size: 13px; font-weight: 600; padding: 1px 4px; border-radius: 4px; }
    .bc.top { background: var(--gc-line); }
    .be { font-size: 11px; font-weight: 400; color: var(--gc-text-2); white-space: nowrap; }
    .chev { font-size: 12px; line-height: 1; color: var(--gc-text-2); display: inline-block; transition: transform .15s; }
    .open .chev { transform: rotate(90deg); }
    .bbody { padding: 0 0 10px 22px; }
    .bbody[hidden] { display: none; }
    .bcol { min-width: 0; }
    .blabel { font-size: 12px; color: var(--gc-text-2); margin: 8px 0 2px; }
    .blabel .sub { margin-left: 4px; }
    .bsum { font-size: 12px; color: var(--gc-text-2); margin: 4px 0 4px; }
    .bsum b { color: var(--gc-text); font-weight: 600; }
    .bsum .pos, .bsum .neg { font-weight: 600; }
    .drow { display: flex; align-items: baseline; gap: 6px; font-size: 12px; padding: 1px 0; }
    .rate { min-width: 34px; text-align: right; color: var(--gc-text-2); flex-shrink: 0; white-space: nowrap; }
    .dn { flex: 1; min-width: 0; overflow: hidden; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
    .dp { font-weight: 600; white-space: nowrap; }
    .drow.dim .dn, .drow.dim .dp { color: var(--gc-text-2); font-weight: 400; }

    /* ── Footer ── */
    #footer {
      display: flex; align-items: center; gap: 10px;
      padding: 7px 14px; border-top: 1px solid var(--gc-line); flex-shrink: 0;
    }
    #status { flex: 1; min-width: 0; font-size: 12px; color: var(--gc-text-2); line-height: 1.4; }
    #status.err { color: var(--gc-text); }
    #coffee { font-size: 12px; color: var(--gc-text-2); text-decoration: none; white-space: nowrap; }
    #coffee:hover { color: var(--gc-accent); }

    /* ── Resize handles ── */
    #resize-handle, #resize-handle-left { position: absolute; bottom: 2px; width: 12px; height: 12px; opacity: .35; }
    #resize-handle { right: 2px; cursor: nwse-resize;
      background: linear-gradient(135deg, transparent 40%, var(--gc-text-2) 40%, var(--gc-text-2) 55%, transparent 55%, transparent 70%, var(--gc-text-2) 70%, var(--gc-text-2) 85%, transparent 85%); }
    #resize-handle-left { left: 2px; cursor: nesw-resize;
      background: linear-gradient(225deg, transparent 40%, var(--gc-text-2) 40%, var(--gc-text-2) 55%, transparent 55%, transparent 70%, var(--gc-text-2) 70%, var(--gc-text-2) 85%, transparent 85%); }
    #resize-handle:hover, #resize-handle-left:hover { opacity: .8; }

    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: var(--gc-line); border-radius: 3px; }
  `;

  // ─── UI Builder ───────────────────────────────────────────────────────────

  // Safe innerHTML replacement via DOMParser — avoids direct assignment of
  // dynamic strings to innerHTML (satisfies addons-linter no-unsanitized rule).
  function setHTML(el, html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    el.replaceChildren(...Array.from(doc.body.childNodes).map(n => document.adoptNode(n)));
  }

  function icon(url) {
    return url ? `<img class="gi" src="${escHtml(url)}" alt="">` : '<span class="gi"></span>';
  }

  function colourStyle(c) {
    const m = COLOR_META[c] || COLOR_META.u;
    return `style="--c:var(${m.token})"`;
  }

  // Name cell: a link to the trade search (or the poe.ninja page) when we can
  // build one, plain text otherwise.
  function nameCell(text, g, ctx, extraTitle) {
    const href = (ctx && (tradeUrl(ctx.leagueName, g.tradeFilter) || ninjaGemUrl(ctx.slug, g.detailsId))) || null;
    if (!href) return `<span class="gn">${escHtml(text)}</span>`;
    const where = href.startsWith('https://www.pathofexile.com/') ? 'trade site' : 'poe.ninja';
    const title = (extraTitle ? extraTitle + '\n' : '') + `Open on the ${where}`;
    return `<a class="gn" href="${escHtml(href)}" target="_blank" rel="noopener noreferrer" title="${escHtml(title)}">${escHtml(text)}</a>`;
  }

  function forSale(g) {
    const n = g.listingCount ?? g.count;
    return n != null ? `${n} for sale` : '';
  }
  function lowLabel(g) {
    const n = g.listingCount ?? g.count;
    return n > 0 ? `only ${n} for sale` : 'hardly any for sale';
  }

  // ─── Gems tab ─────────────────────────────────────────────────────────────
  function renderGemsHtml(results, ui) {
    const stats = ['r', 'g', 'b'].map(c => results.colorStats[c]).filter(Boolean);
    const ranked = [...stats].sort((a, b) => b.poolEv - a.poolEv);
    const best = ranked[0];
    if (!best || !(best.poolEv > 0)) {
      return '<div class="empty">No prices for this league yet.</div>';
    }
    const selKey = ui.selected && results.colorStats[ui.selected] ? ui.selected : best.color;
    const sel = results.colorStats[selKey];
    const bm = COLOR_META[best.color];
    const lqText = `Level ${ui.lq.level}, ${ui.lq.quality}% quality`;

    let html = '<div class="sec verdict full">'
      + '<div class="vline"><span class="vlabel">Best colour to roll</span>'
      + `<span class="vval"><span class="dot lg" ${colourStyle(best.color)}></span>${bm.label} <span class="sep">\u2014</span> avg. value <span class="num hl">${fmtC(best.poolEv)}</span></span></div>`
      + `<div class="sub">Put in a normal gem, pick 1 of 3 different transfigured gems \u00b7 ${lqText}</div>`;
    if (ui.gcp && ui.gcp.price > 0) {
      html += `<div class="sub">20% quality costs about ${fmtC(ui.gcp.price * 20)} (20 \u00d7 Gemcutter\u2019s Prism)</div>`;
    }
    html += '</div>';

    // Colour comparison
    const max = Math.max(...stats.map(s => s.poolEv), 0) || 1;
    html += '<div class="sec full" role="group" aria-label="Colour roll by colour">'
      + ranked.map(s => {
        const m = COLOR_META[s.color];
        const isSel = s.color === selKey;
        const n1 = oneIn(s.hitProb);
        const tip = `Put in any ${m.noun} gem. The Font shows 3 random ${m.noun} transfigured gems and you keep one.\n`
          + 'Avg. value: what the best of your 3 offers sells for, on average (traders call this EV).'
          + (n1 ? `\nEach gem shows up in about 1 of ${n1} rolls (${pct(s.hitProb)}).` : '')
          + (isSel ? '' : '\nClick to see its top prizes.');
        const w = Math.max(2, Math.min(100, s.poolEv / max * 100)).toFixed(1);
        return `<button type="button" class="crow${isSel ? ' sel' : ''}" data-color="${s.color}" aria-pressed="${isSel}" title="${escHtml(tip)}" ${colourStyle(s.color)}>`
          + '<span class="dot"></span>'
          + `<span class="cname">${m.label}</span>`
          + `<span class="cn">${s.poolSize} gems</span>`
          + `<span class="bar"><i style="width:${w}%"></i></span>`
          + `<span class="cval num${s === best ? ' hl' : ''}">${fmtC(s.poolEv)}</span>`
          + '</button>';
      }).join('')
      + '</div>';

    // Top prizes of the selected colour
    const sm = COLOR_META[selKey];
    const n1 = oneIn(sel.hitProb);
    html += '<div class="sec half">'
      + `<div class="shd"><span>Top prizes \u2014 ${sm.label}</span>`
      + (n1 ? `<span class="sub" title="Chance that a given gem is one of your 3 offers: ${pct(sel.hitProb)}">each in ~1 of ${n1} rolls</span>` : '')
      + '</div>';
    if (sel.bingo.length) {
      html += sel.bingo.map(g => {
        const low = g.lowLiquidity === true;
        const tip = low ? `${g.name} \u00b7 ${lowLabel(g)} \u2014 price may be off` : `${g.name}${forSale(g) ? ' \u00b7 ' + forSale(g) : ''}`;
        return `<div class="grow${low ? ' dim' : ''}">`
          + icon(g.icon)
          + nameCell(g.name, g, ui.ctx, tip)
          + (low ? `<span class="liq" title="Few listings \u2014 the price may be off">${escHtml(lowLabel(g))}</span>` : '')
          + `<span class="tr" title="Price change over 7 days">${fmtTrend(g.trend)}</span>`
          + `<span class="gp num">${fmtC(g.sellPrice)}</span>`
          + '</div>';
      }).join('');
    } else {
      html += '<div class="empty">No prices yet</div>';
    }
    html += '</div>';

    // Specific roll
    html += renderSpecificHtml(results.gemPicks, ui);
    return html;
  }

  function renderSpecificHtml(gemPicks, ui) {
    if (!gemPicks || !gemPicks.length) return '';
    const rows = gemPicks.slice(0, ui.topN).map(entry => {
      const cm = COLOR_META[entry.color] || COLOR_META.u;
      // Since 3.28 you choose the version: highlight the best, dim the rest.
      const hasBestFlag = entry.variants.some(v => typeof v.best === 'boolean');
      const fallbackBest = entry.variants.reduce((b, v) => (!b || (v.sellPrice || 0) > (b.sellPrice || 0)) ? v : b, null);
      const isBest = v => hasBestFlag ? v.best === true : v === fallbackBest;
      const bestV = entry.variants.find(isBest) || null;
      const versions = entry.variants.map(v => {
        const b = isBest(v);
        const low = v.lowLiquidity === true;
        const parts = [v.name];
        if (v.sellPrice > 0) parts.push(low ? `${lowLabel(v)} \u2014 price may be off` : forSale(v));
        if (b) parts.push('pick this one');
        const short = v.name.startsWith(entry.baseName + ' of ') ? v.name.slice(entry.baseName.length + 1) : v.name;
        return `<div class="vrow${b ? ' best' : ''}">`
          + nameCell(short, v, ui.ctx, parts.filter(Boolean).join(' \u00b7 '))
          + (low && v.sellPrice > 0 ? `<span class="liq">${escHtml(lowLabel(v))}</span>` : '')
          + `<span class="vp num">${v.sellPrice > 0 ? fmtC(v.sellPrice) : 'no price'}</span>`
          + '</div>';
      }).join('');
      const n = entry.variantCount;
      const rowTip = bestV
        ? `Pick ${bestV.name} \u2014 sells for ${fmtC(bestV.sellPrice)} (best of ${n} version${n === 1 ? '' : 's'})`
        : 'No prices yet';
      return `<div class="pick" ${colourStyle(entry.color)}>`
        + `<div class="grow" title="${escHtml(rowTip)}">`
        + `<span class="dot" title="${cm.label} gem"></span>`
        + icon(entry.variants[0] && entry.variants[0].icon)
        + `<span class="gn">${escHtml(entry.baseName)}</span>`
        + `<span class="tag">${n} version${n === 1 ? '' : 's'}</span>`
        + `<span class="gp num">${entry.ev > 0 ? fmtC(entry.ev) : '\u2014'}</span>`
        + '</div>'
        + `<div class="vers">${versions}</div>`
        + '</div>';
    }).join('');
    return '<div class="sec half">'
      + '<div class="shd"><span>Best gems to transfigure</span><span class="sub">Specific roll</span></div>'
      + '<div class="sub" style="margin:-2px 0 6px">You choose the version, so each gem is worth its priciest one (\u2605).</div>'
      + rows
      + '</div>';
  }

  // ─── Harvest tabs ─────────────────────────────────────────────────────────
  const HARVEST_COPY = {
    catalysts:  { name: 'Catalysts',     noun: 'catalyst' },
    essences:   { name: 'Essences',      noun: 'essence of the same tier' },
    delirium:   { name: 'Delirium Orbs', noun: 'Delirium Orb' },
  };

  // Uses the loader's per-item `swap` flag (a swap always returns a different
  // type, so its value differs per item); falls back to the legacy
  // single-threshold rule when the flag is absent.
  function itemSwaps(item, craftThresh) {
    if (typeof item.swap === 'boolean') return item.swap;
    return craftThresh >= 0 && item.price <= craftThresh;
  }

  function harvestLowLabel(item, isExchange) {
    if (isExchange === false) return lowLabel(item);
    return 'no recent trades';
  }

  // One Harvest result (catalysts, one essence tier, …) → verdict + list.
  function harvestBlockHtml(res, opt) {
    const items = res.items || [];
    const swaps = items.filter(i => itemSwaps(i, res.craftThresh));
    const anySwap = (res.anySwap ?? swaps.length > 0) && swaps.length > 0;
    const lfName = shortLifeforce(res.lfName || 'Primal Crystallised Lifeforce');
    const lfCount = res.lfCount || 30;

    let html = '<div class="sec verdict full">';
    if (opt.title) html += `<div class="kicker">${escHtml(opt.title)}</div>`;
    if (anySwap) {
      const withGain = swaps.filter(i => typeof i.swapGain === 'number');
      const best = withGain.length
        ? withGain.reduce((b, i) => (i.swapGain > b.swapGain ? i : b))
        : swaps.reduce((b, i) => (i.price < b.price ? i : b));
      html += `<div class="vtitle">Swap ${swaps.length} of ${items.length} <span class="sep">\u2014</span> best: ${escHtml(best.name)}`
        + (typeof best.swapGain === 'number' ? ` <span class="num pos">${fmtSigned(best.swapGain)}</span>` : '')
        + '</div>';
    } else {
      html += '<div class="vtitle">Not worth swapping anything right now</div>'
        + '<div class="sub">Keep everything \u2014 every swap loses value on average.</div>';
    }
    const cost = res.lfPrice > 0
      ? `${lfCount} ${lfName} \u2248 ${fmtC(res.craftCost)}`
      : `${lfCount} ${lfName} (no price yet)`;
    html += `<div class="sub" title="${escHtml(lfName + ': ' + (res.lfPrice > 0 ? fmtC(res.lfPrice) + ' each' : 'no price yet'))}">`
      + `Each swap costs ${escHtml(cost)} and gives you a different random ${escHtml(opt.noun)}.</div>`;

    const notes = [];
    if (opt.weightsNote) notes.push(opt.weightsNote);
    if (res.isExchange === false) notes.push('Currency Exchange prices are unavailable \u2014 using player listings instead.');
    if ((res.unweighted || []).length) notes.push('Left out, no swap data yet: ' + res.unweighted.join(', '));
    if ((res.missingWeighted || []).length) notes.push('No price this league: ' + res.missingWeighted.join(', '));
    html += notes.map(n => `<div class="note">${escHtml(n)}</div>`).join('');
    html += '</div>';

    // Swaps first (best gain first), then keeps (priciest first).
    const order = [...items].sort((a, b) => {
      const sa = itemSwaps(a, res.craftThresh), sb = itemSwaps(b, res.craftThresh);
      if (sa !== sb) return sa ? -1 : 1;
      if (sa) return (b.swapGain ?? 0) - (a.swapGain ?? 0);
      return b.price - a.price;
    });
    const showProb = !!opt.showProb;
    html += '<div class="sec full">'
      + `<div class="shd"><span>${items.length} possible result${items.length === 1 ? '' : 's'}</span>`
      + `<span class="sub" title="What a random result is worth on average">avg. value ${fmtC(res.poolEv)}</span></div>`
      + '<div class="hrow hhd" aria-hidden="true"><span class="ind"></span><span class="gi"></span><span class="gn"></span>'
      + (showProb ? '<span class="ch">Chance</span>' : '')
      + '<span class="gain">Profit</span><span class="gp">Price</span></div>';
    for (const item of order) {
      const swap = itemSwaps(item, res.craftThresh);
      const g = item.swapGain;
      let tip;
      if (swap) tip = typeof g === 'number' ? `Swap it: ${fmtSigned(g)} on average, after lifeforce.` : 'Swap it.';
      else tip = typeof g === 'number' && g < 0 ? `Keep it: swapping loses ${fmtC(-g)} on average.` : 'Keep it.';
      const low = item.lowLiquidity === true;
      html += `<div class="hrow${low ? ' dim' : ''}" title="${escHtml(item.name + '\n' + tip)}">`
        + (swap ? '<span class="ind swap">\u21C4 Swap</span>' : '<span class="ind keep">\u2713 Keep</span>')
        + icon(item.icon)
        + `<span class="gn">${escHtml(item.name)}</span>`
        + (low ? `<span class="liq" title="Few trades \u2014 the price may be off">${escHtml(harvestLowLabel(item, res.isExchange))}</span>` : '')
        + (showProb ? `<span class="ch num" title="Chance to get this from a swap">${typeof item.prob === 'number' ? pct(item.prob) : '\u2014'}</span>` : '')
        + `<span class="gain num${swap ? ' pos' : ''}">${swap && typeof g === 'number' ? fmtSigned(g) : ''}</span>`
        + `<span class="gp num">${fmtC(item.price)}</span>`
        + '</div>';
    }
    html += '</div>';
    return html;
  }

  // ─── Forbidden tab ────────────────────────────────────────────────────────
  function renderFJewelsHtml(data) {
    if (!data || (!data.flame.uber && !data.flesh.uber)) {
      return '<div class="empty">No Forbidden Jewel prices for this league yet.</div>';
    }
    const uberOnly = [...HIDDEN_ASCENDANCIES].join(', ');
    const tip = 'Estimate for an unidentified jewel: every passive equally likely.\n'
      + `The ${HIDDEN_ASCENDANCIES.size} Uber-only passives (${uberOnly}) drop only from `
      + 'Uber Exarch (Flame) / Uber Eater (Flesh).';
    function countNote(s) {
      return s.priced != null && s.total != null && s.priced < s.total ? ` <span class="sub">${s.priced} of ${s.total} priced</span>` : '';
    }
    function row(label, s) {
      if (!s) return '';
      return `<tr><td><span class="help" title="${escHtml(tip)}">${label}</span>${countNote(s)}</td>`
        + `<td><b>${fmtD(s.median)}</b></td><td>${fmtD(s.avg)}</td><td>${fmtD(s.min)}</td><td>${fmtD(s.max)}</td></tr>`;
    }
    function block(label, st) {
      const head = st.normal || st.uber;
      if (!head) return '';
      return '<div class="sec half">'
        + `<div class="vline"><span class="vtitle">${escHtml(label)}</span>`
        + `<span class="vval"><span class="sep">Typical, normal boss</span> <span class="num hl">${fmtD(head.median)}</span></span></div>`
        + '<table class="tbl"><thead><tr><th></th>'
        + '<th><span class="help" title="Half the passives sell for more, half for less.">Typical</span></th>'
        + '<th><span class="help" title="What a random unidentified jewel is worth on average. A few very expensive passives pull it up.">Average</span></th>'
        + '<th>Cheapest</th><th>Priciest</th></tr></thead><tbody>'
        + row('From a normal boss', st.normal)
        + row('From an Uber boss', st.uber)
        + '</tbody></table></div>';
    }
    return '<div class="sec full"><div class="sub">What an unidentified Forbidden Flame or Flesh is worth, if every passive is equally likely. Estimate, in divines.</div></div>'
      + block('Forbidden Flame', data.flame) + block('Forbidden Flesh', data.flesh);
  }

  // ─── Bosses tab ───────────────────────────────────────────────────────────
  // ui: { mode: 'normal'|'uber', sort: 'name'|'entry'|'profit', dir: -1|1, open: boss id|null }
  function renderBossesHtml(bossResults, ui) {
    function signed(v) {
      return `<span class="num ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${fmtSigned(v)}</span>`;
    }
    function entryHtml(result) {
      const { entryItems, entryCost } = result;
      if (!entryItems.length) return '<div class="bcol"><div class="drow"><span class="dn">Free</span></div></div>';
      let label, title = '';
      if (entryItems.length === 1) {
        const e = entryItems[0];
        label = `${e.qty}\u00a0\u00d7 ${escHtml(e.name)}`;
      } else {
        const totalQty = entryItems.reduce((s, e) => s + e.qty, 0);
        label = `${totalQty} fragments`;
        title = entryItems.map(e => `${e.qty} \u00d7 ${e.name}`).join('\n');
      }
      const unpriced = entryItems.some(e => e.counted === false);
      return `<div class="bcol"><div class="drow${unpriced ? ' dim' : ''}"${title ? ` title="${escHtml(title)}"` : ''}>`
        + `<span class="dn"${title ? '' : ` title="${escHtml(entryItems[0].name)}"`}>${label}</span>`
        + `<span class="dp num">${entryCost > 0 ? fmtC(entryCost) : 'no price'}</span>`
        + '</div></div>';
    }
    function dropAttrs(d, extraTitle) {
      if (d.counted === false) {
        const why = d.rate == null ? 'Left out of the average \u2014 drop rate unknown.' : 'Left out of the average \u2014 no price on poe.ninja.';
        return `class="drow dim" title="${escHtml(d.name + '\n' + why)}"`;
      }
      return `class="drow"${extraTitle ? ` title="${escHtml(d.name + '\n' + extraTitle)}"` : ''}`;
    }
    const EST_TIP = 'Estimate for an unidentified jewel: the average over its passives, each equally likely. Uber kills can also drop the 7 Uber-only passives.';
    function dropRow(d, extraTitle) {
      const price = d.price > 0 ? fmtC(d.price) : 'no price';
      return `<div ${dropAttrs(d, extraTitle)}>`
        + (d.rate != null ? `<span class="rate num">${pct(d.rate)}</span>` : '<span class="rate" title="Drop rate unknown">?</span>')
        + `<span class="dn" title="${escHtml(d.name)}">${escHtml(d.name)}</span>`
        + (d.est ? `<span class="tag help" title="${escHtml(EST_TIP)}">est.</span>` : '')
        + `<span class="dp num">${price}</span>`
        + '</div>';
    }
    function leftOut(result) {
      const list = result && result.uncounted;
      if (!list || !list.length) return '';
      const parts = list.map(u => u.reason === 'entry-no-price'
        ? `entry ${u.name} (no price)`
        : u.name + (u.reason === 'no-rate' ? ' (drop rate unknown)' : ' (no price)'));
      return `<div class="note">Left out: ${escHtml(parts.join(', '))}</div>`;
    }
    function dropsHtml(result) {
      return '<div class="bcol">'
        + `<div class="bsum">Avg. value <b class="num">${fmtC(result.dropEv)}</b> \u00b7 Profit ${signed(result.netEv)}</div>`
        + result.drops.map(d => dropRow(d)).join('')
        + (result.extraDrops || []).map(d => dropRow(d, 'Bonus drop \u2014 rolled separately from the unique.')).join('')
        + leftOut(result)
        + '</div>';
    }
    const mode = ui && ui.mode === 'uber' ? 'uber' : 'normal';
    const other = mode === 'uber' ? 'normal' : 'uber';
    const MODE_LABEL = { normal: 'Normal', uber: 'Uber' };
    const profit = r => (r[mode] ? r[mode].netEv : null);
    const entryOf = r => (r[mode] ? r[mode].entryCost : null);
    const sort = ui && ['name', 'entry', 'profit'].includes(ui.sort) ? ui.sort : 'profit';
    const dir = (ui && ui.dir) || -1;
    // Bosses without this version always sink to the bottom, whatever the sort.
    const sorted = bossResults.map((r, i) => ({ ...r, i })).sort((a, b) => {
      const ha = a[mode] ? 0 : 1, hb = b[mode] ? 0 : 1;
      if (ha !== hb) return ha - hb;
      if (sort === 'name') return dir * a.boss.label.localeCompare(b.boss.label);
      const k = sort === 'entry' ? entryOf : profit;
      return dir * ((k(a) ?? -Infinity) - (k(b) ?? -Infinity)) || a.boss.label.localeCompare(b.boss.label);
    });

    // The most profitable boss in this version gets highlighted.
    let top = null;
    for (const r of bossResults) {
      const p = profit(r);
      if (p != null && p > 0 && (!top || p > top.p)) top = { r, p };
    }

    function cells(r) {
      const res = r[mode];
      if (!res) return `<span class="bc be">\u2014</span><span class="bc be">no ${MODE_LABEL[mode]}</span>`;
      const entry = res.entryItems.length ? (res.entryCost > 0 ? fmtC(res.entryCost) : 'no price') : 'free';
      const isTop = top && top.r.boss === r.boss;
      return `<span class="bc bent num">${entry}</span>`
        + `<span class="bc${isTop ? ' top' : ''}">${signed(res.netEv)}</span>`;
    }
    function sortBtn(key, label, cls) {
      const on = sort === key;
      const arrow = on ? (dir < 0 ? ' \u25BE' : ' \u25B4') : '';
      const how = key === 'name' ? 'by name' : key === 'entry' ? 'by entry cost' : 'by profit';
      return `<button type="button" class="bsort${cls ? ' ' + cls : ''}${on ? ' on' : ''}" data-sort="${key}" aria-pressed="${on}" title="Sort ${how}">${label}${arrow}</button>`;
    }
    function modeBtn(v) {
      const on = v === mode;
      return `<button type="button" class="bmode${on ? ' on' : ''}" data-mode="${v}" aria-pressed="${on}">${MODE_LABEL[v]}</button>`;
    }

    const rows = sorted.map(r => {
      const { boss, i } = r;
      const res = r[mode];
      const open = ui && ui.open === boss.id;
      const addDrops = res ? res.additionalDrops || [] : [];
      const body = res
        ? (res.entryItems.length ? '<div class="blabel">Entry cost</div>' + entryHtml(res) : '')
          + '<div class="blabel">Unique drop \u00b7 one per kill</div>'
          + dropsHtml(res)
          + (addDrops.length
            ? '<div class="blabel">Bonus drops</div>'
              + addDrops.map(d => dropRow(d, 'Bonus drop \u2014 rolled separately from the unique.')).join('')
            : '')
          + '<div class="note">Prices are for identified items; unidentified ones often sell for more.</div>'
        : `<div class="sub">${escHtml(boss.label)} has no ${MODE_LABEL[mode]} version. Switch to ${MODE_LABEL[other]} to see it.</div>`;
      return `<div class="bitem${open ? ' open' : ''}${res ? '' : ' none'}">`
        + `<button type="button" class="brow" data-boss="${escHtml(boss.id)}" aria-expanded="${open}" aria-controls="bd-${i}">`
        + '<span class="chev" aria-hidden="true">\u25B8</span>'
        + `<span class="bname">${escHtml(boss.label)}</span>`
        + cells(r)
        + '</button>'
        + `<div class="bbody" id="bd-${i}"${open ? '' : ' hidden'}>` + body + '</div></div>';
    }).join('');

    return '<div class="sec full bintro">'
      + '<div class="bmodes" role="group" aria-label="Boss version">' + modeBtn('normal') + modeBtn('uber') + '</div>'
      + '<div class="sub">Profit per kill, after the entry cost. Click a boss to see its drops.</div></div>'
      + '<div class="sec full btbl">'
      + '<div class="bhead">' + sortBtn('name', 'Boss', 'bh-name') + sortBtn('entry', 'Entry') + sortBtn('profit', 'Profit') + '</div>'
      + rows
      + '</div>';
  }

  // ─── Panel ────────────────────────────────────────────────────────────────
  const TAB_ORDER = ['gems', 'catalysts', 'essences', 'delirium', 'fjewels', 'bosses'];
  const STATUS_TITLE = 'Live prices from poe.ninja. Kept for 10 minutes, or press Refresh for the latest.';

  function buildPanel(league) {
    const host = document.createElement('div');
    host.id = 'gemcheck-host';
    host.style.cssText = 'position:fixed;top:80px;right:20px;z-index:2147483647;';
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });

    // Inject CSS safely — textContent never parses as HTML
    const style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);

    // Static panel structure — no dynamic expressions in this string
    const tpl = document.createElement('template');
    tpl.innerHTML = '<div id="panel" tabindex="-1" data-theme="exalted">'
      + '<div id="hdr">'
      +   '<svg id="logo" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="gc-logo" x1="0" y1="0" x2="1" y2="1">'
      +     '<stop offset="0" stop-color="var(--gc-accent)"/><stop offset="1" stop-color="color-mix(in srgb, var(--gc-accent) 55%, var(--gc-page))"/></linearGradient></defs>'
      +     '<path d="M7 3h10l4 6-9 12L3 9z" fill="url(#gc-logo)"/>'
      +     '<path d="M3 9h18M7 3l5 18M17 3l-5 18" stroke="var(--gc-page)" stroke-opacity=".4" stroke-width="1" fill="none"/></svg>'
      +   '<span id="title">GemCheck</span>'
      +   '<span id="league-badge"></span>'
      +   '<span class="sp"></span>'
      +   '<button type="button" class="ib" id="btn-theme" aria-pressed="false">'
      +     '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor"/></svg>'
      +   '</button>'
      +   '<button type="button" class="ib" id="btn-refresh" title="Get the latest prices (R)">'
      +     '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9"/><path d="M13.5 2.5v3h-3"/></svg>'
      +     '<span>Refresh</span></button>'
      +   '<button type="button" class="ib" id="btn-min" title="Minimise (Esc)" aria-label="Minimise">'
      +     '<svg id="ico-min" width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 8h8"/></svg>'
      +     '<svg id="ico-max" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" style="display:none"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/></svg>'
      +   '</button>'
      +   '<button type="button" class="ib" id="btn-close" title="Close until you reload the page" aria-label="Close">'
      +     '<svg width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>'
      +   '</button>'
      + '</div>'
      + '<div id="tabs" role="tablist" aria-label="GemCheck sections">'
      +   '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="gems" title="Divine Font: which gems to transfigure">Gems</button>'
      +   '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="catalysts" title="Harvest swap: worth it or not">Catalysts</button>'
      +   '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="essences" title="Harvest swap: worth it or not">Essences</button>'
      +   '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="delirium" title="Harvest swap: worth it or not">Deli Orbs</button>'
      +   '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="fjewels" title="Forbidden Flame / Flesh: what an unidentified one is worth">Forbidden</button>'
      +   '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="bosses" title="Is the kill worth the entry cost?">Bosses</button>'
      + '</div>'
      + '<div id="ctrl">'
      +   '<div class="ctl"><label for="top-n">Show top</label>'
      +     '<select id="top-n">'
      +       '<option value="3">3</option>'
      +       '<option value="5">5</option>'
      +       '<option value="8" selected>8</option>'
      +     '</select></div>'
      +   '<div class="ctl">'
      +     '<select id="gem-lq" aria-label="Gem level and quality" title="Prices are for uncorrupted gems at this level and quality.">'
      +       '<option value="1-0">Level 1, 0% quality</option>'
      +       '<option value="1-20">Level 1, 20% quality</option>'
      +       '<option value="20-0">Level 20, 0% quality</option>'
      +       '<option value="20-20">Level 20, 20% quality</option>'
      +     '</select></div>'
      + '</div>'
      + '<div id="body" role="tabpanel"><div class="empty">Loading\u2026</div></div>'
      + '<div id="footer">'
      +   '<span id="status" role="status">Loading\u2026</span>'
      +   '<a id="coffee" href="https://buymeacoffee.com/lebedevsd" target="_blank" rel="noopener noreferrer">&#x2615; Buy me a coffee</a>'
      + '</div>'
      + '<div id="resize-handle"></div>'
      + '<div id="resize-handle-left"></div>'
      + '</div>';
    shadow.appendChild(tpl.content);

    // Set dynamic value safely via textContent — never treated as markup
    shadow.getElementById('league-badge').textContent = league;

    return { host, shadow };
  }

  function renderIntoBody(shadow, html, statusText) {
    const body = shadow.getElementById('body');
    const status = shadow.getElementById('status');
    if (!html) html = '<div class="empty">No prices for this league yet.</div>';
    setHTML(body, html);
    status.className = '';
    status.textContent = statusText || '';
    status.title = STATUS_TITLE;
  }

  // ─── Drag ─────────────────────────────────────────────────────────────────
  function makeDraggable(host, hdr, onDone) {
    let ox = 0, oy = 0;
    hdr.addEventListener('mousedown', e => {
      if (e.target.closest('button')) return;
      ox = e.clientX - host.offsetLeft;
      oy = e.clientY - host.offsetTop;
      const onMove = ev => {
        host.style.right = 'auto';
        host.style.left = (ev.clientX - ox) + 'px';
        host.style.top  = (ev.clientY - oy) + 'px';
      };
      const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        onDone();
      };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  }

  // ─── Resize ───────────────────────────────────────────────────────────────
  const MIN_W = 420;
  // Keep the bottom edge (footer, resize handles) on screen.
  function clampHeight(host, h) {
    const top = Math.max(0, host.getBoundingClientRect().top);
    return Math.max(200, Math.min(h, window.innerHeight - top - 8));
  }
  function makeResizable(shadow, onDone) {
    const host   = shadow.host;
    const panel  = shadow.getElementById('panel');

    function track(onMove) {
      const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup',  onUp);
        onDone();
      };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup',  onUp);
    }

    shadow.getElementById('resize-handle').addEventListener('mousedown', e => {
      e.preventDefault(); e.stopPropagation();
      const startX = e.clientX, startY = e.clientY;
      const startW = panel.offsetWidth, startH = panel.offsetHeight;
      track(ev => {
        panel.style.width     = Math.max(MIN_W, startW + ev.clientX - startX) + 'px';
        panel.style.maxHeight = clampHeight(host, startH + ev.clientY - startY) + 'px';
      });
    });

    shadow.getElementById('resize-handle-left').addEventListener('mousedown', e => {
      e.preventDefault(); e.stopPropagation();
      const startX = e.clientX, startY = e.clientY;
      const startW = panel.offsetWidth, startH = panel.offsetHeight;
      const startLeft = host.getBoundingClientRect().left;
      track(ev => {
        const newW = Math.max(MIN_W, startW - (ev.clientX - startX));
        panel.style.width     = newW + 'px';
        panel.style.maxHeight = clampHeight(host, startH + ev.clientY - startY) + 'px';
        host.style.right = 'auto';
        host.style.left  = (startLeft + startW - newW) + 'px';
      });
    });
  }

  // Controller of the live panel (set by init), used by SPA navigation.
  let panelCtl = null;
  // Set when the user clicks Close: SPA navigation must not bring the panel
  // back until the league changes (a full page load resets it naturally).
  let userClosed = false;
  let closedLeague = null;

  // ─── Main ─────────────────────────────────────────────────────────────────
  async function init() {
    const prefs = await loadPrefs();
    document.getElementById('gemcheck-host')?.remove();
    if (!document.body || !tabFromUrl()) return;

    let league = leagueFromUrl();
    let leagueName = null; // resolved display/API name, null until known
    const { host, shadow } = buildPanel(league);

    const body   = shadow.getElementById('body');
    const status = shadow.getElementById('status');
    const ctrl   = shadow.getElementById('ctrl');
    const panel  = shadow.getElementById('panel');
    const tabsEl = shadow.getElementById('tabs');
    const footer = shadow.getElementById('footer');
    const themeBtn = shadow.getElementById('btn-theme');

    // ── Restore preferences ──
    let theme = prefs.theme === 'vaal' ? 'vaal' : 'exalted';
    let topN = [3, 5, 8].includes(prefs.topN) ? prefs.topN : 8;
    let gemLQ = { level: 1, quality: 0 };
    if (typeof prefs.lq === 'string' && /^(1|20)-(0|20)$/.test(prefs.lq)) {
      const [l, q] = prefs.lq.split('-').map(Number);
      gemLQ = { level: l, quality: q };
    }
    shadow.getElementById('top-n').value = String(topN);
    shadow.getElementById('gem-lq').value = `${gemLQ.level}-${gemLQ.quality}`;
    if (prefs.size && prefs.size.w > 0) panel.style.width = Math.max(MIN_W, Math.min(window.innerWidth - 8, prefs.size.w)) + 'px';
    if (prefs.pos && isFinite(prefs.pos.left) && isFinite(prefs.pos.top)) {
      const left = Math.max(0, Math.min(window.innerWidth - 120, prefs.pos.left));
      const top  = Math.max(0, Math.min(window.innerHeight - 40, prefs.pos.top));
      host.style.right = 'auto';
      host.style.left = left + 'px';
      host.style.top = top + 'px';
    }

    if (prefs.size && prefs.size.h > 0) panel.style.maxHeight = clampHeight(host, prefs.size.h) + 'px';
    const onWinResize = () => {
      if (!host.isConnected) { window.removeEventListener('resize', onWinResize); return; }
      if (panel.style.maxHeight) panel.style.maxHeight = clampHeight(host, parseInt(panel.style.maxHeight, 10) || 200) + 'px';
    };
    window.addEventListener('resize', onWinResize);

    function applyTheme() {
      panel.dataset.theme = theme;
      const next = otherTheme(theme);
      themeBtn.title = `Theme: ${THEMES[theme]} \u2014 switch to ${THEMES[next]} (T)`;
      themeBtn.setAttribute('aria-label', `Switch to ${THEMES[next]} theme`);
      themeBtn.setAttribute('aria-pressed', theme === 'vaal' ? 'true' : 'false');
    }
    function toggleTheme() {
      theme = otherTheme(theme);
      applyTheme();
      savePrefs({ theme });
    }
    applyTheme();

    makeDraggable(host, shadow.getElementById('hdr'), () => {
      const r = host.getBoundingClientRect();
      savePrefs({ pos: { left: Math.round(r.left), top: Math.round(r.top) } });
    });
    makeResizable(shadow, () => {
      const r = host.getBoundingClientRect();
      savePrefs({
        size: { w: panel.offsetWidth, h: parseInt(panel.style.maxHeight, 10) || 0 },
        pos: { left: Math.round(r.left), top: Math.round(r.top) },
      });
    });

    new ResizeObserver(entries => {
      body.classList.toggle('wide', entries[0].contentRect.width >= 760);
    }).observe(body);

    let activeTab = tabFromUrl() || 'gems';
    let renderedTab = null;
    let reqSeq = 0; // only the latest loadTab may render
    let gemView = null; // { results, gcp } of the last Gems render
    let selectedColour = null;
    let bossView = null; // results of the last Bosses load
    const bossUi = { mode: 'normal', sort: 'profit', dir: -1, open: null };

    function updateLeagueBadge() {
      const badge = shadow.getElementById('league-badge');
      badge.textContent = league;
      leagueName = null;
      if (typeof resolveLeagueName === 'function') {
        const asked = league;
        Promise.resolve(resolveLeagueName(asked)).then(name => {
          if (name && asked === league) {
            badge.textContent = name;
            leagueName = name;
            if (renderedTab === 'gems' && gemView) renderGems();
          }
        }).catch(() => {});
      }
    }
    updateLeagueBadge();

    function renderGems() {
      const ui = {
        topN, lq: gemLQ, gcp: gemView.gcp, selected: selectedColour,
        ctx: { leagueName, slug: league },
      };
      const r = gemView.results;
      renderIntoBody(shadow, renderGemsHtml(r, ui), `${r.totalTransfig} transfigured gems \u00b7 live poe.ninja prices`);
      body.querySelectorAll('.crow[data-color]').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedColour = btn.dataset.color;
          renderGems();
          body.querySelector(`.crow[data-color="${selectedColour}"]`)?.focus({ preventScroll: true });
        });
      });
    }

    function renderBosses(focusSel) {
      renderIntoBody(shadow, renderBossesHtml(bossView, bossUi), 'Drop rates from poewiki \u00b7 live poe.ninja prices');
      body.querySelectorAll('.bsort[data-sort]').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.sort;
          if (bossUi.sort === key) bossUi.dir = -bossUi.dir;
          else { bossUi.sort = key; bossUi.dir = key === 'name' ? 1 : -1; }
          renderBosses(`.bsort[data-sort="${key}"]`);
        });
      });
      body.querySelectorAll('.bmode[data-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (bossUi.mode === btn.dataset.mode) return;
          bossUi.mode = btn.dataset.mode;
          renderBosses(`.bmode[data-mode="${bossUi.mode}"]`);
        });
      });
      // Accordion: one boss open at a time, toggled in place (no re-render).
      body.querySelectorAll('.brow[data-boss]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.boss;
          bossUi.open = bossUi.open === id ? null : id;
          body.querySelectorAll('.brow[data-boss]').forEach(b => {
            const on = b.dataset.boss === bossUi.open;
            b.setAttribute('aria-expanded', on ? 'true' : 'false');
            b.closest('.bitem').classList.toggle('open', on);
            const det = shadow.getElementById(b.getAttribute('aria-controls'));
            if (det) det.hidden = !on;
          });
        });
      });
      if (focusSel) body.querySelector(focusSel)?.focus({ preventScroll: true });
    }

    function setActiveTab(tab) {
      activeTab = tab;
      shadow.querySelectorAll('.tab').forEach(el => {
        const on = el.dataset.tab === tab;
        el.classList.toggle('active', on);
        el.setAttribute('aria-selected', on ? 'true' : 'false');
        el.tabIndex = on ? 0 : -1;
      });
      ctrl.style.display = tab === 'gems' && !isMinimised() ? '' : 'none';
    }

    function bustTab(lg, tab) {
      if (typeof bustLeague === 'function') { bustLeague(lg); return; }
      if (tab === 'gems') bustCache(lg, 'SkillGem');
      else if (tab === 'fjewels') { bustCache(lg, 'stash-ForbiddenJewel'); bustCache(lg, 'UniqueJewel'); }
      else if (tab === 'bosses') {
        bustCache(lg, 'stash-ForbiddenJewel');
        ['UniqueWeapon', 'UniqueArmour', 'UniqueJewel', 'UniqueAccessory', 'UniqueFlask', 'UniqueMap', 'Fragment']
          .forEach(t => bustCache(lg, t));
      }
      else bustCache(lg, HARVEST_TABS[tab]?.type || tab);
    }

    function done(tab) { renderedTab = tab; }

    async function loadTab(tab, bust = false) {
      const my = ++reqSeq;
      const lg = league;
      const stale = () => my !== reqSeq || !host.isConnected;
      setActiveTab(tab);
      if (renderedTab !== tab) {
        setHTML(body, '<div class="empty">Loading\u2026</div>');
        renderedTab = null;
      }
      status.className = 'load';
      status.textContent = `Loading ${leagueName || lg} prices\u2026`;
      status.title = '';
      if (TAB_API_HINT[tab]) console.debug('[GemCheck] data:', TAB_API_HINT[tab]);
      if (bust) bustTab(lg, tab);

      try {
        if (tab === 'gems') {
          const [data, currData] = await Promise.all([
            fetchItems(lg, 'SkillGem'),
            fetchExchange(lg, 'Currency').catch(() => ({ lines: [], items: [] })),
          ]);
          if (stale()) return;
          const currLines = normalizeExchangeData(currData).lines;
          const gcpLine   = currLines.find(l => l.name === "Gemcutter's Prism");
          const gcp = { price: gcpLine ? (gcpLine.primaryValue || 0) : 0, icon: gcpLine ? (gcpLine.icon || '') : '' };
          gemView = { results: processGems(data, topN, gemLQ), gcp };
          renderGems();
        } else if (tab === 'fjewels') {
          const [stashData, itemData] = await Promise.allSettled([
            fetchStash(lg, 'ForbiddenJewel'),
            fetchItems(lg, 'UniqueJewel'),
          ]);
          if (stale()) return;
          const stash = stashData.status === 'fulfilled' ? stashData.value : null;
          const item  = itemData.status  === 'fulfilled' ? itemData.value  : null;
          const data = stash || item || { lines: [] };
          renderIntoBody(shadow, renderFJewelsHtml(processFJewels(data)), 'Average price per passive \u00b7 live poe.ninja prices');
        } else if (tab === 'bosses') {
          const priceData = await fetchBossPrices(lg);
          if (stale()) return;
          bossView = BOSS_DATA.map(boss => ({
            boss,
            normal: processBoss(boss, 'normal', priceData),
            uber:   processBoss(boss, 'uber',   priceData),
          }));
          renderBosses();
        } else if (tab === 'essences') {
          const cfg = HARVEST_TABS.essences;
          const [data, lfData, itemData] = await Promise.all([
            (cfg.useExchange ? fetchExchange(lg, cfg.type) : fetchItems(lg, cfg.type)),
            fetchLifeforce(lg),
            cfg.useExchange ? fetchItems(lg, cfg.type).catch(() => ({ lines: [] })) : Promise.resolve({ lines: [] }),
          ]);
          if (stale()) return;
          const itemIcons = {};
          for (const l of (itemData.lines || [])) { if (l.name && l.icon) itemIcons[l.name] = l.icon; }
          const enrichedLf = { ...lfData, icons: { ...itemIcons, ...(lfData.icons || {}) } };
          const tiers = processEssences(data, enrichedLf);
          const html = tiers && tiers.length
            ? tiers.map(res => harvestBlockHtml({ ...res, lfName: 'Primal Crystallised Lifeforce', lfCount: 30 },
                { title: `${res.tier} Essences`, noun: HARVEST_COPY.essences.noun })).join('')
            : '<div class="empty">No Essences prices for this league yet.</div>';
          renderIntoBody(shadow, html, 'Harvest swaps \u00b7 live poe.ninja prices');
          status.title = 'Every essence of the tier is equally likely. ' + STATUS_TITLE;
        } else {
          const cfg = HARVEST_TABS[tab];
          const copy = HARVEST_COPY[tab] || { name: cfg.label, noun: 'item' };
          const [dataResult, lfData, itemData] = await Promise.all([
            (cfg.useExchange ? fetchExchange(lg, cfg.type) : fetchItems(lg, cfg.type))
              .catch(() => ({ lines: [], _unavailable: true })),
            fetchLifeforce(lg),
            cfg.useExchange ? fetchItems(lg, cfg.type).catch(() => ({ lines: [] })) : Promise.resolve({ lines: [] }),
          ]);
          if (stale()) return;
          const itemIcons = {};
          for (const l of (itemData.lines || [])) { if (l.name && l.icon) itemIcons[l.name] = l.icon; }
          const enrichedLf = { ...lfData, icons: { ...itemIcons, ...(lfData.icons || {}) } };
          const res = dataResult._unavailable ? null : processHarvest(dataResult, enrichedLf, cfg);
          const empty = `<div class="empty">No ${escHtml(copy.name)} prices for this league yet.</div>`;
          const html = res ? harvestBlockHtml(res, { noun: copy.noun, showProb: res.showProb, weightsNote: cfg.weightsNote }) : empty;
          const weighted = !!cfg.weights;
          renderIntoBody(shadow, html, weighted
            ? 'Swap chances from ~2,000 real swaps recorded by lifewithoutpants_ (YouTube) \u00b7 live poe.ninja prices'
            : 'Harvest swaps \u00b7 live poe.ninja prices');
          if (!weighted) status.title = 'Swap chances are estimated from how often each one trades. ' + STATUS_TITLE;
        }
        done(tab);
      } catch (err) {
        if (stale()) return;
        console.warn('[GemCheck] load failed:', err, TAB_API_HINT[tab] || '');
        const msg = friendlyError(err);
        if (renderedTab !== tab) setHTML(body, `<div class="empty">${escHtml(msg)}</div>`);
        status.className = 'err';
        status.textContent = '\u26A0 ' + msg;
        status.title = '';
      }
    }

    function isMinimised() {
      return body.style.display === 'none';
    }
    function toggleMinimise() {
      const hidden = isMinimised();
      if (!hidden) {
        // Keep focus in the panel so Esc can expand it again.
        const a = shadow.activeElement;
        if (a && (body.contains(a) || tabsEl.contains(a) || ctrl.contains(a) || footer.contains(a))) panel.focus({ preventScroll: true });
      }
      [body, tabsEl, footer].forEach(el => (el.style.display = hidden ? '' : 'none'));
      if (hidden) setActiveTab(activeTab); else ctrl.style.display = 'none';
      const btn = shadow.getElementById('btn-min');
      btn.title = hidden ? 'Minimise (Esc)' : 'Expand (Esc)';
      btn.setAttribute('aria-label', hidden ? 'Minimise' : 'Expand');
      shadow.getElementById('ico-min').style.display = hidden ? '' : 'none';
      shadow.getElementById('ico-max').style.display = hidden ? 'none' : '';
    }

    // Wire tab clicks
    shadow.querySelectorAll('.tab').forEach(el => {
      el.addEventListener('click', () => loadTab(el.dataset.tab));
    });

    themeBtn.onclick = toggleTheme;
    shadow.getElementById('btn-refresh').onclick = () => loadTab(activeTab, true);
    shadow.getElementById('btn-close').onclick   = () => { host.remove(); panelCtl = null; userClosed = true; closedLeague = leagueFromUrl(); };
    shadow.getElementById('btn-min').onclick     = toggleMinimise;
    shadow.getElementById('top-n').onchange = e => {
      topN = parseInt(e.target.value, 10);
      savePrefs({ topN });
      loadTab('gems');
    };
    shadow.getElementById('gem-lq').onchange = e => {
      const [l, q] = e.target.value.split('-').map(Number);
      gemLQ = { level: l, quality: q };
      savePrefs({ lq: e.target.value });
      loadTab('gems');
    };

    // Keyboard — only while focus is inside the panel (keydown never reaches
    // this listener otherwise). ←/→ tabs, R refresh, T theme, Esc minimise.
    panel.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'SELECT' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (isMinimised()) return;
        const i = TAB_ORDER.indexOf(activeTab);
        const next = TAB_ORDER[(i + (e.key === 'ArrowRight' ? 1 : TAB_ORDER.length - 1)) % TAB_ORDER.length];
        e.preventDefault(); e.stopPropagation();
        loadTab(next);
        shadow.querySelector(`.tab[data-tab="${next}"]`)?.focus();
      } else if ((e.key === 'r' || e.key === 'R') && !e.shiftKey) {
        e.preventDefault(); e.stopPropagation();
        loadTab(activeTab, true);
      } else if ((e.key === 't' || e.key === 'T') && !e.shiftKey) {
        e.preventDefault(); e.stopPropagation();
        toggleTheme();
      } else if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        toggleMinimise();
      }
    });
    // Clicking non-focusable panel content focuses the panel so keys work.
    panel.addEventListener('mousedown', e => {
      if (!e.target.closest('button, select, input, a')) panel.focus({ preventScroll: true });
    });

    panelCtl = {
      host,
      get league() { return league; },
      get activeTab() { return activeTab; },
      setLeague(lg, tab) {
        league = lg;
        gemView = null;
        renderedTab = null;
        updateLeagueBadge();
        loadTab(tab || activeTab);
      },
      showTab(tab) { if (tab !== activeTab) loadTab(tab); },
    };

    loadTab(activeTab);
  }

  // ─── SPA navigation detection ─────────────────────────────────────────────
  // poe.ninja navigates with history.pushState in the page (MAIN) world; the
  // patch there is in src/interceptor.js, which posts {__gcNav} here. popstate
  // covers back/forward, and a cheap href poll is the last-resort fallback.
  let lastHref = location.href;
  let lastUrlTab = tabFromUrl();
  let navTimer = 0;

  function onUrlMaybeChanged() {
    if (location.href === lastHref) return;
    clearTimeout(navTimer);
    // Let the SPA settle (it may push/replace several times in a row).
    navTimer = setTimeout(handleNavigation, 250);
  }

  function handleNavigation() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    const tab = tabFromUrl();
    const prevUrlTab = lastUrlTab;
    lastUrlTab = tab;

    const ctl = panelCtl && panelCtl.host.isConnected ? panelCtl : null;
    if (!tab) {
      if (ctl) ctl.host.style.display = 'none';
      return;
    }
    if (!ctl) {
      // No panel yet (first supported page in this tab, or the user closed it).
      if (userClosed) {
        if (leagueFromUrl() === closedLeague) return;
        userClosed = false;
      }
      setTimeout(() => { if (tabFromUrl() && !(panelCtl && panelCtl.host.isConnected)) init(); }, 300);
      return;
    }
    ctl.host.style.display = '';
    const lg = leagueFromUrl();
    if (lg !== ctl.league) {
      ctl.setLeague(lg, tab !== prevUrlTab ? tab : ctl.activeTab);
    } else if (tab !== prevUrlTab) {
      ctl.showTab(tab);
    }
  }

  window.addEventListener('message', e => {
    if (e.source !== window || e.origin !== location.origin) return;
    if (e.data && e.data.__gcNav) onUrlMaybeChanged();
  });
  window.addEventListener('popstate', onUrlMaybeChanged);
  setInterval(onUrlMaybeChanged, 1000);

  // Initial load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
