/* GemCheck – pure formatters for panel text and links (no DOM, no state). */
(function (GC) {
  'use strict';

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

  GC.format = {
    fmtC, fmtSigned, fmtD, pct, fmtTrend, oneIn, shortLifeforce,
    tradeUrl, ninjaGemUrl, friendlyError, escHtml,
  };
})(globalThis.GC = globalThis.GC || {});
