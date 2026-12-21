/* GemCheck – Bosses tab: HTML builder and registry entry. */
(function (GC) {
  'use strict';

  const { fmtC, fmtSigned, pct, escHtml } = GC.format;
  const { LIVE } = GC.html;
  const tabs = GC.tabs = GC.tabs || {};
  const builders = GC.tabHtml = GC.tabHtml || {};

  // ui: { sort: 'best'|'name'|'normal'|'uber', dir: -1|1, open: boss id|null }
  function renderBossesHtml(bossResults, ui) {
    function signed(v) {
      return `<span class="num ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${fmtSigned(v)}</span>`;
    }
    function entryHtml(result) {
      if (!result) return '<div class="bcol"></div>';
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
    // `alt` = the same drop priced for the other version (bonus drops are
    // shared, but Forbidden jewels are worth more from an Uber kill).
    function dropRow(d, extraTitle, alt) {
      const est = d.est || (alt && alt.est);
      const price = d.price > 0 ? fmtC(d.price) : 'no price';
      const both = alt && fmtC(alt.price) !== fmtC(d.price);
      return `<div ${dropAttrs(d, extraTitle)}>`
        + (d.rate != null ? `<span class="rate num">${pct(d.rate)}</span>` : '<span class="rate" title="Drop rate unknown">?</span>')
        + `<span class="dn" title="${escHtml(d.name)}">${escHtml(d.name)}</span>`
        + (est ? `<span class="tag help" title="${escHtml(EST_TIP)}">est.</span>` : '')
        + (both
          ? `<span class="dp num" title="Normal \u00b7 Uber">${price} \u00b7 ${alt.price > 0 ? fmtC(alt.price) : 'no price'}</span>`
          : `<span class="dp num">${price}</span>`)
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
      if (!result) return '<div class="bcol"><div class="sub">No prices yet</div></div>';
      return '<div class="bcol">'
        + `<div class="bsum">Avg. value <b class="num">${fmtC(result.dropEv)}</b> \u00b7 Profit ${signed(result.netEv)}</div>`
        + result.drops.map(d => dropRow(d)).join('')
        + (result.extraDrops || []).map(d => dropRow(d, 'Bonus drop \u2014 rolled separately from the unique.')).join('')
        + leftOut(result)
        + '</div>';
    }
    const profit = (r, v) => (r[v] ? r[v].netEv : null);
    const best = r => Math.max(profit(r, 'normal') ?? -Infinity, profit(r, 'uber') ?? -Infinity);
    const sort = (ui && ui.sort) || 'best';
    const dir = (ui && ui.dir) || -1;
    const keyOf = r => (sort === 'name' ? r.boss.label : sort === 'best' ? best(r) : (profit(r, sort) ?? -Infinity));
    const sorted = bossResults.map((r, i) => ({ ...r, i })).sort((a, b) => {
      const ka = keyOf(a), kb = keyOf(b);
      if (sort === 'name') return dir * String(ka).localeCompare(String(kb));
      return dir * (ka - kb) || a.boss.label.localeCompare(b.boss.label);
    });

    // The single most profitable cell in the table gets highlighted.
    let top = null;
    for (const r of bossResults) {
      for (const v of ['normal', 'uber']) {
        const p = profit(r, v);
        if (p != null && p > 0 && (!top || p > top.p)) top = { r, v, p };
      }
    }

    function cell(r, v) {
      const res = r[v];
      if (!res) return '<span class="bc"><span class="sub">\u2014</span></span>';
      const isTop = top && top.r.boss === r.boss && top.v === v;
      const entry = res.entryItems.length ? (res.entryCost > 0 ? fmtC(res.entryCost) : 'no price') : 'free';
      return `<span class="bc${isTop ? ' top' : ''}">${signed(res.netEv)}`
        + `<span class="be">entry ${entry}</span></span>`;
    }
    function sortBtn(key, label, cls) {
      const on = sort === key;
      const arrow = on ? (dir < 0 ? ' \u25BE' : ' \u25B4') : '';
      const how = key === 'name' ? 'by name' : `by ${label.toLowerCase()} profit`;
      return `<button type="button" class="bsort${cls ? ' ' + cls : ''}${on ? ' on' : ''}" data-sort="${key}" aria-pressed="${on}" title="Sort ${how}">${label}${arrow}</button>`;
    }

    const rows = sorted.map(r => {
      const { boss, normal, uber, i } = r;
      const open = ui && ui.open === boss.id;
      const hasEntry = (normal && normal.entryItems.length) || (uber && uber.entryItems.length);
      const addDrops = (normal || uber)?.additionalDrops || [];
      const altDrops = normal && uber ? uber.additionalDrops || [] : [];
      return `<div class="bitem${open ? ' open' : ''}">`
        + `<button type="button" class="brow" data-boss="${escHtml(boss.id)}" aria-expanded="${open}" aria-controls="bd-${i}">`
        + '<span class="chev" aria-hidden="true">\u25B8</span>'
        + `<span class="bname">${escHtml(boss.label)}</span>`
        + cell(r, 'normal') + cell(r, 'uber')
        + '</button>'
        + `<div class="bbody" id="bd-${i}"${open ? '' : ' hidden'}>`
        + '<div class="bcols"><div class="bcol-title">Normal</div><div class="bcol-title">Uber</div></div>'
        + (hasEntry ? '<div class="blabel">Entry cost</div><div class="bcols">' + entryHtml(normal) + entryHtml(uber) + '</div>' : '')
        + '<div class="blabel">Unique drop \u00b7 one per kill</div>'
        + '<div class="bcols">' + dropsHtml(normal) + dropsHtml(uber) + '</div>'
        + (addDrops.length
          ? '<div class="blabel">Bonus drops <span class="sub">normal and uber</span></div>'
            + addDrops.map((d, k) => dropRow(d, 'Bonus drop \u2014 rolled separately from the unique.', altDrops[k])).join('')
          : '')
        + '<div class="note">Prices are for identified items; unidentified ones often sell for more.</div>'
        + '</div></div>';
    }).join('');

    return '<div class="sec full"><div class="sub">Profit per kill, after the entry cost. Click a boss to see its drops.</div></div>'
      + '<div class="sec full btbl">'
      + '<div class="bhead">' + sortBtn('name', 'Boss', 'bh-name') + sortBtn('normal', 'Normal') + sortBtn('uber', 'Uber') + '</div>'
      + rows
      + '</div>';
  }

  tabs.bosses = {
    id: 'bosses', label: 'Bosses', title: 'Is the kill worth the entry cost?', paths: ['fragments', 'invitations'],
    async load(lg) {
      const priceData = await fetchBossPrices(lg);
      return { results: BOSS_DATA.map(boss => ({
        boss,
        normal: processBoss(boss, 'normal', priceData),
        uber:   processBoss(boss, 'uber',   priceData),
      })) };
    },
    render: (view, ui) => ({ html: renderBossesHtml(view.results, ui), status: `Drop rates from poewiki \u00b7 ${LIVE}` }),
    initUi: () => ({ sort: 'best', dir: -1, open: null }),
    onClick(el, ui, root) {
      const sortBtn = el.closest('.bsort[data-sort]');
      if (sortBtn) {
        const key = sortBtn.dataset.sort;
        if (ui.sort === key) ui.dir = -ui.dir;
        else { ui.sort = key; ui.dir = key === 'name' ? 1 : -1; }
        return `.bsort[data-sort="${key}"]`;
      }
      // Accordion: one boss open at a time, toggled in place (no re-render).
      const row = el.closest('.brow[data-boss]');
      if (row) {
        ui.open = ui.open === row.dataset.boss ? null : row.dataset.boss;
        root.querySelectorAll('.brow[data-boss]').forEach(b => {
          const on = b.dataset.boss === ui.open;
          b.setAttribute('aria-expanded', on ? 'true' : 'false');
          b.closest('.bitem').classList.toggle('open', on);
          const det = root.getRootNode().getElementById(b.getAttribute('aria-controls'));
          if (det) det.hidden = !on;
        });
      }
      return null;
    },
  };

  Object.assign(builders, { renderBossesHtml });
})(globalThis.GC = globalThis.GC || {});
