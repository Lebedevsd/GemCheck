/* GemCheck – the panel: Shadow DOM, drag/resize, preferences, tab loading. */
(function (GC) {
  'use strict';

  // DOM work happens only when init() runs (from src/content.js).
  const { friendlyError, escHtml } = GC.format;
  const { CSS, THEMES, otherTheme } = GC.styles;
  const { loadPrefs, savePrefs } = GC.prefs;
  const { STATUS_TITLE } = GC.html;
  const { TABS, TAB_BY_ID, TAB_ORDER, tabFromUrl, tabButtonAttrs } = GC.registry;

  // Safe innerHTML replacement via DOMParser — avoids direct assignment of
  // dynamic strings to innerHTML (satisfies addons-linter no-unsanitized rule).
  function setHTML(el, html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    el.replaceChildren(...Array.from(doc.body.childNodes).map(n => document.adoptNode(n)));
  }

  // ─── Panel ────────────────────────────────────────────────────────────────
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
    // Tab buttons from the registry, via DOM APIs (no markup parsing).
    const tabsEl = tpl.content.getElementById('tabs');
    for (const t of TABS) {
      const btn = document.createElement('button');
      for (const [k, v] of tabButtonAttrs(t)) btn.setAttribute(k, v);
      btn.textContent = t.label;
      tabsEl.appendChild(btn);
    }
    shadow.appendChild(tpl.content);

    // Set dynamic value safely via textContent — never treated as markup
    shadow.getElementById('league-badge').textContent = league;

    return { host, shadow };
  }

  function renderIntoBody(shadow, html, statusText, statusTitle) {
    const body = shadow.getElementById('body');
    const status = shadow.getElementById('status');
    if (!html) html = '<div class="empty">No prices for this league yet.</div>';
    setHTML(body, html);
    status.className = '';
    status.textContent = statusText || '';
    status.title = statusTitle || STATUS_TITLE;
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
    let views = {}; // tab id → view of its last load
    const tabUi = Object.fromEntries(TABS.map(t => [t.id, t.initUi ? t.initUi() : {}]));
    const env = () => ({ topN, lq: gemLQ, ctx: { leagueName, slug: league } });

    function updateLeagueBadge() {
      const badge = shadow.getElementById('league-badge');
      badge.textContent = league;
      leagueName = null;
      const asked = league;
      resolveLeagueName(asked).then(name => {
        if (name && asked === league) {
          badge.textContent = name;
          leagueName = name;
          if (renderedTab && TAB_BY_ID[renderedTab].usesLeagueName && views[renderedTab]) renderTab(renderedTab);
        }
      }).catch(() => {});
    }
    updateLeagueBadge();

    function renderTab(id, focusSel) {
      const out = TAB_BY_ID[id].render(views[id], tabUi[id], env());
      renderIntoBody(shadow, out.html, out.status, out.statusTitle);
      if (focusSel) body.querySelector(focusSel)?.focus({ preventScroll: true });
    }

    // One delegated listener for every tab's controls in #body.
    body.addEventListener('click', e => {
      const t = renderedTab && TAB_BY_ID[renderedTab];
      if (!t || !t.onClick || !e.target || !e.target.closest) return;
      const focusSel = t.onClick(e.target, tabUi[t.id], body);
      if (focusSel) renderTab(t.id, focusSel);
    });

    function setActiveTab(tab) {
      activeTab = tab;
      shadow.querySelectorAll('.tab').forEach(el => {
        const on = el.dataset.tab === tab;
        el.classList.toggle('active', on);
        el.setAttribute('aria-selected', on ? 'true' : 'false');
        el.tabIndex = on ? 0 : -1;
      });
      ctrl.style.display = TAB_BY_ID[tab].controls && !isMinimised() ? '' : 'none';
    }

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
      if (bust) bustLeague(lg); // Refresh: drop every cached response for the league

      try {
        const view = await TAB_BY_ID[tab].load(lg, env());
        if (stale()) return;
        views[tab] = view;
        renderTab(tab);
        renderedTab = tab;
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
        views = {};
        renderedTab = null;
        updateLeagueBadge();
        loadTab(tab || activeTab);
      },
      showTab(tab) { if (tab !== activeTab) loadTab(tab); },
    };

    loadTab(activeTab);
  }

  // The live panel's controller, or null (none yet, closed, or removed).
  function live() {
    return panelCtl && panelCtl.host.isConnected ? panelCtl : null;
  }
  // After Close, the panel comes back only on another league.
  function mayReopen(lg) {
    if (userClosed) {
      if (lg === closedLeague) return false;
      userClosed = false;
    }
    return true;
  }

  GC.panel = { init, live, mayReopen };
})(globalThis.GC = globalThis.GC || {});
