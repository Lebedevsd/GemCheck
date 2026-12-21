/* GemCheck – panel stylesheet (Shadow DOM) and theme names. */
(function (GC) {
  'use strict';

  const THEMES = { exalted: 'Exalted', vaal: 'Vaal' };
  function otherTheme(t) { return t === 'vaal' ? 'exalted' : 'vaal'; }

  // ─── CSS (Shadow DOM) ─────────────────────────────────────────────────────
  // Every colour is a --gc-* token on #panel; the two themes only swap tokens.
  const CSS = `
    :host { all: initial; }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    #panel {
      --gc-page: #0a0e16; --gc-surface: #10161f; --gc-text: #e7eaf0; --gc-text-2: #9aa3b2; --gc-line: #263041;
      --gc-accent: #e9b64f; --gc-pos: #4fc48b; --gc-neg: #f27a6e; --gc-gem-b: #6aa7ff;
      --gc-gem-r: var(--gc-neg); --gc-gem-g: var(--gc-pos);
      font: 13px/1.4 system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      color: var(--gc-text);
      background: var(--gc-surface);
      border: 1px solid var(--gc-line);
      border-radius: 12px;
      width: 460px;
      max-height: 88vh;
      display: flex;
      flex-direction: column;
      box-shadow: 0 18px 40px rgba(0,0,0,.45), 0 0 0 1px rgba(0,0,0,.3);
      overflow: hidden;
      position: relative;
      scrollbar-color: var(--gc-line) transparent;
    }
    #panel[data-theme="vaal"] {
      --gc-page: #0e0b09; --gc-surface: #16110e; --gc-text: #ede3d1; --gc-text-2: #a99b87; --gc-line: #322920;
      --gc-accent: #f2894a; --gc-pos: #a3c860; --gc-neg: #ee6a86; --gc-gem-b: #78a8ec;
    }
    #panel:focus { outline: none; }
    button, select, a { font: inherit; color: inherit; }
    :focus-visible { outline: 2px solid var(--gc-accent); outline-offset: 2px; }
    .num { font-variant-numeric: tabular-nums; }
    .pos { color: var(--gc-pos); }
    .neg { color: var(--gc-neg); }
    .hl  { color: var(--gc-accent); }
    .sub { font-size: 12px; color: var(--gc-text-2); }

    /* ── Header ── */
    #hdr {
      display: flex; align-items: center; gap: 8px;
      padding: 8px 8px 8px 12px;
      border-bottom: 1px solid var(--gc-line);
      cursor: grab; user-select: none; flex-shrink: 0;
    }
    #hdr:active { cursor: grabbing; }
    #logo { display: block; flex-shrink: 0; }
    #title { font-size: 14px; font-weight: 650; white-space: nowrap; }
    #league-badge {
      font-size: 12px; color: var(--gc-text-2);
      border: 1px solid var(--gc-line); border-radius: 999px; padding: 0 8px;
      min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .sp { flex: 1; }
    .ib {
      appearance: none; background: none; border: 0; cursor: pointer;
      height: 26px; min-width: 26px; padding: 0 6px; border-radius: 6px;
      display: inline-flex; align-items: center; justify-content: center; gap: 5px;
      color: var(--gc-text-2); font-size: 12px; white-space: nowrap;
    }
    .ib:hover { background: var(--gc-line); color: var(--gc-text); }
    .ib svg { display: block; flex-shrink: 0; }

    /* ── Tabs ── */
    #tabs {
      display: flex; gap: 2px; padding: 0 6px;
      border-bottom: 1px solid var(--gc-line);
      overflow-x: auto; scrollbar-width: none; flex-shrink: 0;
    }
    #tabs::-webkit-scrollbar { display: none; }
    .tab {
      appearance: none; background: none; border: 0; border-bottom: 2px solid transparent;
      padding: 8px 6px 6px; font-size: 12px; color: var(--gc-text-2);
      cursor: pointer; white-space: nowrap; user-select: none;
    }
    .tab:hover { color: var(--gc-text); }
    .tab.active { color: var(--gc-text); border-bottom-color: var(--gc-accent); font-weight: 600; }
    .tab:focus-visible { outline-offset: -2px; }

    /* ── Controls (Gems) ── */
    #ctrl {
      display: flex; align-items: center; gap: 14px; flex-wrap: wrap;
      padding: 8px 14px; border-bottom: 1px solid var(--gc-line);
      font-size: 12px; color: var(--gc-text-2); flex-shrink: 0;
    }
    .ctl { display: flex; align-items: center; gap: 6px; }
    select {
      background: var(--gc-page); color: var(--gc-text);
      border: 1px solid var(--gc-text-2); border-radius: 6px;
      padding: 2px 6px; font-size: 12px; cursor: pointer;
    }
    select:focus-visible { outline-offset: 1px; }

    /* ── Body ── */
    #body { overflow-y: auto; flex: 1; min-height: 0; }
    #body.wide { display: grid; grid-template-columns: 1fr 1fr; align-content: start; }
    #body.wide > .full { grid-column: 1 / -1; }
    #body.wide > .half:nth-child(odd of .half) { border-right: 1px solid var(--gc-line); }
    .sec { padding: 12px 14px; border-bottom: 1px solid var(--gc-line); min-width: 0; }
    .empty { padding: 24px 14px; text-align: center; color: var(--gc-text-2); font-size: 12px; }

    /* ── Verdict ── */
    .vline { display: flex; align-items: baseline; justify-content: space-between; gap: 4px 10px; flex-wrap: wrap; }
    .vlabel { color: var(--gc-text-2); }
    .vval { font-size: 14px; font-weight: 650; display: flex; align-items: center; gap: 6px; }
    .vtitle { font-size: 14px; font-weight: 650; }
    .sep { color: var(--gc-text-2); font-weight: 400; }
    .kicker { font-size: 12px; font-weight: 600; color: var(--gc-text-2); margin-bottom: 3px; }
    .verdict .sub { margin-top: 3px; }
    .note { font-size: 12px; color: var(--gc-text-2); margin-top: 6px; }

    /* ── Colour rows ── */
    .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; display: inline-block; background: var(--c); }
    .dot.lg { width: 10px; height: 10px; }
    .crow {
      appearance: none; background: none; border: 0; cursor: pointer; text-align: left;
      display: grid; grid-template-columns: 10px 46px 62px 1fr 56px; align-items: center; gap: 8px;
      width: calc(100% + 16px); padding: 5px 8px; margin: 0 -8px; border-radius: 6px;
    }
    .crow:hover { background: color-mix(in srgb, var(--gc-line) 55%, transparent); }
    .crow.sel { background: var(--gc-line); }
    .crow.sel .cname, .crow.sel .cval { font-weight: 650; }
    .cname { font-size: 13px; }
    .cn { font-size: 12px; color: var(--gc-text-2); }
    .bar { height: 6px; border-radius: 3px; background: var(--gc-line); overflow: hidden; }
    .crow.sel .bar { background: var(--gc-surface); }
    .bar i { display: block; height: 100%; border-radius: 3px; background: var(--c); }
    .cval { text-align: right; font-size: 13px; }

    /* ── Section heads ── */
    .shd { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    .shd .sub { font-weight: 400; text-align: right; }

    /* ── Item rows (gems, harvest) ── */
    .grow, .hrow { display: flex; align-items: center; gap: 8px; padding: 3px 0; min-height: 28px; }
    .gi { width: 20px; height: 20px; flex-shrink: 0; object-fit: contain; display: block; }
    .gn {
      flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      color: var(--gc-text); text-decoration: none;
    }
    a.gn:hover { text-decoration: underline; text-underline-offset: 2px; }
    a.gn:focus-visible { outline-offset: 0; }
    .gp { font-weight: 600; min-width: 52px; text-align: right; white-space: nowrap; }
    .tr { font-size: 12px; min-width: 46px; text-align: right; white-space: nowrap; color: var(--gc-text-2); }
    .liq { font-size: 12px; color: var(--gc-text-2); white-space: nowrap; flex-shrink: 0; }
    .tag { font-size: 12px; color: var(--gc-text-2); white-space: nowrap; flex-shrink: 0; }
    .dim .gn, .dim .gp { color: var(--gc-text-2); font-weight: 400; }
    .dim .gi { opacity: .55; }

    /* ── Specific roll ── */
    .pick { padding: 2px 0 6px; }
    .vers { padding-left: 44px; }
    .vrow { display: flex; align-items: baseline; gap: 8px; font-size: 12px; padding: 1px 0; color: var(--gc-text-2); }
    .vrow .gn { color: inherit; }
    .vrow .vp { white-space: nowrap; text-align: right; min-width: 52px; }
    .vrow.best { color: var(--gc-text); font-weight: 600; }
    .vrow.best .gn::before { content: '\\2605\\00a0'; color: var(--gc-accent); }

    /* ── Harvest ── */
    .ind { font-size: 12px; min-width: 56px; white-space: nowrap; flex-shrink: 0; }
    .ind.keep { color: var(--gc-text-2); }
    .ind.swap { color: var(--gc-pos); font-weight: 600; }
    .ch { font-size: 12px; color: var(--gc-text-2); min-width: 44px; text-align: right; white-space: nowrap; }
    .gain { font-size: 12px; min-width: 50px; text-align: right; white-space: nowrap; font-weight: 600; }
    .hhd { min-height: 0; padding: 0 0 4px; font-size: 12px; color: var(--gc-text-2); }
    .hhd .gp, .hhd .gain { font-weight: 400; color: var(--gc-text-2); font-size: 12px; }
    .hhd .gi { height: 0; }

    /* ── Forbidden ── */
    .tbl { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    .tbl th { text-align: right; font-weight: 400; color: var(--gc-text-2); padding: 2px 0 4px 10px; white-space: nowrap; }
    .tbl td { text-align: right; padding: 3px 0 3px 10px; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .tbl th:first-child, .tbl td:first-child { text-align: left; padding-left: 0; }
    .tbl td:first-child { white-space: normal; }
    [title].help { cursor: help; text-decoration: underline dotted; text-underline-offset: 3px; }

    /* ── Bosses ── */
    .btbl { padding-top: 6px; padding-bottom: 6px; }
    .bintro { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .bmodes { display: inline-flex; border: 1px solid var(--gc-line); border-radius: 6px; padding: 2px; flex-shrink: 0; }
    .bmode {
      appearance: none; background: none; border: 0; cursor: pointer; border-radius: 4px;
      padding: 3px 12px; font-size: 12px; font-weight: 600; color: var(--gc-text-2);
    }
    .bmode:hover { color: var(--gc-text); }
    .bmode.on { background: var(--gc-line); color: var(--gc-text); }
    .bhead, .brow { display: grid; grid-template-columns: 14px 1fr 72px 80px; align-items: center; gap: 8px; }
    .bent { font-weight: 400; color: var(--gc-text-2); }
    .bitem.none .bname { color: var(--gc-text-2); font-weight: 400; }
    .bhead { padding: 0 8px 4px; margin: 0 -8px; border-bottom: 1px solid var(--gc-line); }
    .bsort {
      appearance: none; background: none; border: 0; cursor: pointer; padding: 2px 0;
      font-size: 12px; color: var(--gc-text-2); text-align: right; white-space: nowrap;
    }
    .bsort.bh-name { grid-column: 2; text-align: left; }
    .bsort:hover, .bsort.on { color: var(--gc-text); }
    .bsort.on { font-weight: 600; }
    .bitem { border-bottom: 1px solid var(--gc-line); }
    .bitem:last-child { border-bottom: 0; }
    .brow {
      appearance: none; background: none; border: 0; cursor: pointer; text-align: left;
      width: calc(100% + 16px); padding: 5px 8px; margin: 0 -8px; border-radius: 6px;
    }
    .brow:hover { background: color-mix(in srgb, var(--gc-line) 55%, transparent); }
    .bname { font-size: 13px; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bc { display: flex; flex-direction: column; align-items: flex-end; font-size: 13px; font-weight: 600; padding: 1px 4px; border-radius: 4px; }
    .bc.top { background: var(--gc-line); }
    .be { font-size: 11px; font-weight: 400; color: var(--gc-text-2); white-space: nowrap; }
    .chev { font-size: 12px; line-height: 1; color: var(--gc-text-2); display: inline-block; transition: transform .15s; }
    .open .chev { transform: rotate(90deg); }
    .bbody { padding: 0 0 10px 22px; }
    .bbody[hidden] { display: none; }
    .bcol { min-width: 0; }
    .blabel { font-size: 12px; color: var(--gc-text-2); margin: 8px 0 2px; }
    .blabel .sub { margin-left: 4px; }
    .bsum { font-size: 12px; color: var(--gc-text-2); margin: 4px 0 4px; }
    .bsum b { color: var(--gc-text); font-weight: 600; }
    .bsum .pos, .bsum .neg { font-weight: 600; }
    .drow { display: flex; align-items: baseline; gap: 6px; font-size: 12px; padding: 1px 0; }
    .rate { min-width: 34px; text-align: right; color: var(--gc-text-2); flex-shrink: 0; white-space: nowrap; }
    .dn { flex: 1; min-width: 0; overflow: hidden; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
    .dp { font-weight: 600; white-space: nowrap; }
    .drow.dim .dn, .drow.dim .dp { color: var(--gc-text-2); font-weight: 400; }

    /* ── Footer ── */
    #footer {
      display: flex; align-items: center; gap: 10px;
      padding: 7px 14px; border-top: 1px solid var(--gc-line); flex-shrink: 0;
    }
    #status { flex: 1; min-width: 0; font-size: 12px; color: var(--gc-text-2); line-height: 1.4; }
    #status.err { color: var(--gc-text); }
    #coffee { font-size: 12px; color: var(--gc-text-2); text-decoration: none; white-space: nowrap; }
    #coffee:hover { color: var(--gc-accent); }

    /* ── Resize handles ── */
    #resize-handle, #resize-handle-left { position: absolute; bottom: 2px; width: 12px; height: 12px; opacity: .35; }
    #resize-handle { right: 2px; cursor: nwse-resize;
      background: linear-gradient(135deg, transparent 40%, var(--gc-text-2) 40%, var(--gc-text-2) 55%, transparent 55%, transparent 70%, var(--gc-text-2) 70%, var(--gc-text-2) 85%, transparent 85%); }
    #resize-handle-left { left: 2px; cursor: nesw-resize;
      background: linear-gradient(225deg, transparent 40%, var(--gc-text-2) 40%, var(--gc-text-2) 55%, transparent 55%, transparent 70%, var(--gc-text-2) 70%, var(--gc-text-2) 85%, transparent 85%); }
    #resize-handle:hover, #resize-handle-left:hover { opacity: .8; }

    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: var(--gc-line); border-radius: 3px; }
  `;

  GC.styles = { CSS, THEMES, otherTheme };
})(globalThis.GC = globalThis.GC || {});
