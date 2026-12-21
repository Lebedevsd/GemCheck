/* GemCheck – HTML helpers shared by the tab builders (strings only, no DOM). */
(function (GC) {
  'use strict';

  const { tradeUrl, ninjaGemUrl, escHtml } = GC.format;

  // Status line: the default tooltip and the shared suffix.
  const STATUS_TITLE = 'Live prices from poe.ninja. Kept for 10 minutes, or press Refresh for the latest.';
  const LIVE = 'live poe.ninja prices';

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

  GC.html = { STATUS_TITLE, LIVE, icon, colourStyle, nameCell, forSale, lowLabel };
})(globalThis.GC = globalThis.GC || {});
