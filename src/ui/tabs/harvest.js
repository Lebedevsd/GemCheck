/* GemCheck – Harvest tabs (Catalysts, Essences, Delirium Orbs): HTML builder and registry entries. */
(function (GC) {
  'use strict';

  const { fmtC, fmtSigned, pct, shortLifeforce, escHtml } = GC.format;
  const { STATUS_TITLE, LIVE, icon, lowLabel } = GC.html;
  const tabs = GC.tabs = GC.tabs || {};
  const builders = GC.tabHtml = GC.tabHtml || {};

  const HARVEST_TITLE = 'Harvest swap: worth it or not';

  function harvestLowLabel(item, isExchange) {
    if (isExchange === false) return lowLabel(item);
    return 'no recent trades';
  }

  // One Harvest result (catalysts, one essence tier, …) → verdict + list.
  function harvestBlockHtml(res, opt) {
    const items = res.items || [];
    // The loader's per-item `swap` flag (a swap always returns a different
    // type, so its value differs per item).
    const swaps = items.filter(i => i.swap);
    const anySwap = swaps.length > 0;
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
      const sa = !!a.swap, sb = !!b.swap;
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
      const swap = !!item.swap;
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

  // Lifeforce prices, with icons from the tab's stash data filled in.
  function lifeforceWithIcons(lfData, itemData) {
    const itemIcons = {};
    for (const l of (itemData.lines || [])) { if (l.name && l.icon) itemIcons[l.name] = l.icon; }
    return { ...lfData, icons: { ...itemIcons, ...(lfData.icons || {}) } };
  }

  // Harvest inputs. `soft`: a failed price fetch shows the empty state
  // (data._unavailable) instead of an error.
  async function loadHarvestInputs(lg, cfg, soft) {
    const main = cfg.useExchange ? fetchExchange(lg, cfg.type) : fetchItems(lg, cfg.type);
    const [data, lfData, itemData] = await Promise.all([
      soft ? main.catch(() => ({ lines: [], _unavailable: true })) : main,
      fetchLifeforce(lg),
      cfg.useExchange ? fetchItems(lg, cfg.type).catch(() => ({ lines: [] })) : Promise.resolve({ lines: [] }),
    ]);
    return { data, lf: lifeforceWithIcons(lfData, itemData) };
  }

  // Catalysts, Delirium Orbs: one processHarvest result per tab.
  function harvestTab(id, label, name, noun, paths) {
    return {
      id, label, title: HARVEST_TITLE, name, noun, paths,
      async load(lg) {
        const cfg = HARVEST_TABS[id];
        const { data, lf } = await loadHarvestInputs(lg, cfg, true);
        return { res: data._unavailable ? null : processHarvest(data, lf, cfg) };
      },
      render(view) {
        const cfg = HARVEST_TABS[id];
        const res = view.res;
        const html = res
          ? harvestBlockHtml(res, { noun, showProb: res.showProb, weightsNote: cfg.weightsNote })
          : `<div class="empty">No ${escHtml(name)} prices for this league yet.</div>`;
        return cfg.weights
          ? { html, status: `Swap chances from ~2,000 real swaps recorded by lifewithoutpants_ (YouTube) \u00b7 ${LIVE}` }
          : { html, status: `Harvest swaps \u00b7 ${LIVE}`,
            statusTitle: 'Swap chances are estimated from how often each one trades. ' + STATUS_TITLE };
      },
    };
  }

  // No page of its own: the Currency page opens on Gems (see tabs/gems.js).
  tabs.catalysts = harvestTab('catalysts', 'Catalysts', 'Catalysts', 'catalyst', []);
  tabs.essences = {
    id: 'essences', label: 'Essences', title: HARVEST_TITLE, paths: ['essences'],
    async load(lg) {
      const { data, lf } = await loadHarvestInputs(lg, HARVEST_TABS.essences, false);
      return { tiers: processEssences(data, lf) };
    },
    render(view) {
      const tiers = view.tiers;
      const html = tiers && tiers.length
        ? tiers.map(res => harvestBlockHtml({ ...res, lfName: 'Primal Crystallised Lifeforce', lfCount: 30 },
          { title: `${res.tier} Essences`, noun: 'essence of the same tier' })).join('')
        : '<div class="empty">No Essences prices for this league yet.</div>';
      return { html, status: `Harvest swaps \u00b7 ${LIVE}`,
        statusTitle: 'Every essence of the tier is equally likely. ' + STATUS_TITLE };
    },
  };
  tabs.delirium = harvestTab('delirium', 'Deli Orbs', 'Delirium Orbs', 'Delirium Orb', ['delirium-orbs']);

  Object.assign(builders, { harvestBlockHtml });
})(globalThis.GC = globalThis.GC || {});
