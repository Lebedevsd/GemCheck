/* GemCheck – Gems tab (Divine Font): HTML builders and registry entry. */
(function (GC) {
  'use strict';

  const { fmtC, pct, fmtTrend, oneIn, escHtml } = GC.format;
  const { LIVE, icon, colourStyle, nameCell, forSale, lowLabel } = GC.html;
  const tabs = GC.tabs = GC.tabs || {};
  const builders = GC.tabHtml = GC.tabHtml || {};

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
      const bestV = entry.variants.find(v => v.best) || null;
      const versions = entry.variants.map(v => {
        const b = v.best === true;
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

  tabs.gems = {
    id: 'gems', label: 'Gems', title: 'Divine Font: which gems to transfigure', paths: ['skill-gems', 'currency'],
    controls: true,          // the Show top / level-quality bar
    usesLeagueName: true,    // trade links: re-render once the name resolves
    async load(lg, env) {
      const [data, currData] = await Promise.all([
        fetchItems(lg, 'SkillGem'),
        fetchExchange(lg, 'Currency').catch(() => ({ lines: [], items: [] })),
      ]);
      const gcpLine = normalizeExchangeData(currData).lines.find(l => l.name === "Gemcutter's Prism");
      const gcp = { price: gcpLine ? (gcpLine.primaryValue || 0) : 0, icon: gcpLine ? (gcpLine.icon || '') : '' };
      return { results: processGems(data, env.topN, env.lq), gcp };
    },
    render(view, ui, env) {
      const r = view.results;
      const html = renderGemsHtml(r, { topN: env.topN, lq: env.lq, gcp: view.gcp, selected: ui.selected, ctx: env.ctx });
      return { html, status: `${r.totalTransfig} transfigured gems \u00b7 ${LIVE}` };
    },
    initUi: () => ({ selected: null }),
    onClick(el, ui) {
      const btn = el.closest('.crow[data-color]');
      if (!btn) return null;
      ui.selected = btn.dataset.color;
      return `.crow[data-color="${ui.selected}"]`;
    },
  };

  Object.assign(builders, { renderGemsHtml, renderSpecificHtml });
})(globalThis.GC = globalThis.GC || {});
