(function () {
  'use strict';

  // Entry point, loaded last: the only content script that touches the page
  // on load. The panel itself lives in src/ui/panel.js (GC.panel), the tabs in
  // src/ui/tabs/*.js and src/ui/registry.js (GC.registry).
  const { tabFromUrl } = GC.registry;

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

    const ctl = GC.panel.live();
    if (!tab) {
      if (ctl) ctl.host.style.display = 'none';
      return;
    }
    if (!ctl) {
      // No panel yet (first supported page in this tab, or the user closed it).
      if (!GC.panel.mayReopen(leagueFromUrl())) return;
      setTimeout(() => { if (tabFromUrl() && !GC.panel.live()) GC.panel.init(); }, 300);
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
    document.addEventListener('DOMContentLoaded', GC.panel.init);
  } else {
    GC.panel.init();
  }
})();
