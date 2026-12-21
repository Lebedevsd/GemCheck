/* GemCheck – tab registry: the tabs of src/ui/tabs/*.js in tab-bar order, URL → tab. */
(function (GC) {
  'use strict';

  // ─── Tab registry ─────────────────────────────────────────────────────────
  // One entry per panel tab, in tab-bar order:
  //   id, label, title     tab button (data-tab, text, tooltip)
  //   paths                URL substrings that open the panel on this tab
  //   load(lg, env)        fetch + process* → plain view object
  //   render(view, ui, env) pure → { html, status, statusTitle? }
  //   initUi()             per-tab UI state kept across renders (optional)
  //   onClick(el, ui, root) delegated click in #body; returns a selector to
  //                        re-render and focus, or null (optional)
  // env: { topN, lq, ctx: { leagueName, slug } } — the panel-wide settings.
  // Each src/ui/tabs/ file registers its entries in GC.tabs (loaded before this file).
  const TAB_ORDER = ['gems', 'catalysts', 'essences', 'delirium', 'fjewels', 'bosses'];
  const TABS = TAB_ORDER.map(id => GC.tabs && GC.tabs[id]);
  if (TABS.some(t => !t) || Object.keys(GC.tabs).length !== TABS.length) {
    throw new Error('[GemCheck] tab registry: GC.tabs does not match TAB_ORDER (manifest load order?)');
  }
  const TAB_BY_ID = Object.fromEntries(TABS.map(t => [t.id, t]));
  // URL precedence: 'delirium-orbs' wins over 'currency' (Gems) and 'essences';
  // 'skill-gems' wins over the rest.
  const URL_ORDER = ['delirium', 'gems', 'catalysts', 'essences', 'fjewels', 'bosses'];

  // Tab button attributes, in markup order (buildPanel sets them on the DOM).
  function tabButtonAttrs(t) {
    return [['type', 'button'], ['class', 'tab'], ['role', 'tab'], ['aria-selected', 'false'], ['data-tab', t.id], ['title', t.title]];
  }

  // Content scripts are injected on every poe.ninja page (so client-side
  // navigation from e.g. the home page still works); the panel itself is only
  // shown on supported PoE1 economy pages (each tab's `paths`, see TABS).
  // Astrolabes page: no panel — the tab is hidden (see HARVEST_TABS in data.js).
  function tabFromUrl(p = location.pathname) {
    if (!p.includes('/economy/') || p.startsWith('/poe2')) return null;
    for (const id of URL_ORDER) {
      if (TAB_BY_ID[id].paths.some(part => p.includes(part))) return id;
    }
    return null;
  }

  GC.registry = { TABS, TAB_BY_ID, TAB_ORDER, URL_ORDER, tabFromUrl, tabButtonAttrs };
})(globalThis.GC = globalThis.GC || {});
