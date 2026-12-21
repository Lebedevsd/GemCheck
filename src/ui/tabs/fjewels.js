/* GemCheck – Forbidden tab (Forbidden Flame / Flesh): HTML builder and registry entry. */
(function (GC) {
  'use strict';

  const { fmtD, escHtml } = GC.format;
  const { LIVE } = GC.html;
  const tabs = GC.tabs = GC.tabs || {};
  const builders = GC.tabHtml = GC.tabHtml || {};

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

  tabs.fjewels = {
    id: 'fjewels', label: 'Forbidden', title: 'Forbidden Flame / Flesh: what an unidentified one is worth',
    paths: ['forbidden-jewels'],
    async load(lg) {
      const [stashData, itemData] = await Promise.allSettled([
        fetchStash(lg, 'ForbiddenJewel'),
        fetchItems(lg, 'UniqueJewel'),
      ]);
      const stash = stashData.status === 'fulfilled' ? stashData.value : null;
      const item  = itemData.status  === 'fulfilled' ? itemData.value  : null;
      return { jewels: processFJewels(stash || item || { lines: [] }) };
    },
    render: view => ({ html: renderFJewelsHtml(view.jewels), status: `Average price per passive \u00b7 ${LIVE}` }),
  };

  Object.assign(builders, { renderFJewelsHtml });
})(globalThis.GC = globalThis.GC || {});
