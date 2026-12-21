/* GemCheck – Bosses tab: HTML builder and registry entry. */
(function (GC) {
  'use strict';

  const { fmtC, fmtSigned, pct, escHtml } = GC.format;
  const { LIVE } = GC.html;
  const tabs = GC.tabs = GC.tabs || {};
  const builders = GC.tabHtml = GC.tabHtml || {};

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
    initUi: () => ({ mode: 'normal', sort: 'profit', dir: -1, open: null }),
    onClick(el, ui, root) {
      const modeBtn = el.closest('.bmode[data-mode]');
      if (modeBtn) {
        ui.mode = modeBtn.dataset.mode;
        return `.bmode[data-mode="${ui.mode}"]`;
      }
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
