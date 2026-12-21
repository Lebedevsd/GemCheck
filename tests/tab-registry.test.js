'use strict';
// The tab registry (GC.registry, src/ui/registry.js; entries from
// src/ui/tabs/*.js): URL → tab, tab order, tab buttons and the delegated
// click handlers.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./helpers/load');
const R = require('./helpers/render');

const { registry: h, format: { escHtml } } = load().GC;

test('tabFromUrl maps every supported economy page', () => {
  const cases = {
    '/poe1/economy/covens/skill-gems': 'gems',
    '/poe1/economy/covens/skill-gems/divergent-arc': 'gems',
    '/poe1/economy/covens/currency': 'catalysts',
    '/poe1/economy/covens/essences': 'essences',
    '/poe1/economy/covens/delirium-orbs': 'delirium',
    '/poe1/economy/covens/forbidden-jewels': 'fjewels',
    '/poe1/economy/covens/fragments': 'bosses',
    '/poe1/economy/covens/invitations': 'bosses',
    '/poe1/economy/standard/currency': 'catalysts',
  };
  for (const [p, tab] of Object.entries(cases)) assert.equal(h.tabFromUrl(p), tab, p);
});

test('tabFromUrl returns null off the supported pages', () => {
  for (const p of ['/', '/poe1/builds/covens', '/poe1/economy/covens/astrolabes', '/poe1/economy/covens/fossils',
    '/poe2/economy/dawn/currency', '/poe2/economy/dawn/skill-gems', '/poe1/skill-gems']) {
    assert.equal(h.tabFromUrl(p), null, p);
  }
});

test('tabFromUrl keeps the old precedence when a path matches two tabs', () => {
  assert.equal(h.tabFromUrl('/poe1/economy/currency/delirium-orbs'), 'delirium');
  assert.equal(h.tabFromUrl('/poe1/economy/essences/skill-gems'), 'gems');
  assert.deepEqual(plain([...h.URL_ORDER].sort()), plain([...h.TAB_ORDER].sort()));
});

test('tabFromUrl defaults to location.pathname', () => {
  const env = load({ pathname: '/poe1/economy/covens/fragments' });
  assert.equal(env.GC.registry.tabFromUrl(), 'bosses');
});

test('TAB_ORDER and the tab buttons follow the registry', () => {
  assert.deepEqual(plain(h.TAB_ORDER), ['gems', 'catalysts', 'essences', 'delirium', 'fjewels', 'bosses']);
  // The markup the static template had before the registry, byte for byte.
  const expected = ''
    + '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="gems" title="Divine Font: which gems to transfigure">Gems</button>'
    + '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="catalysts" title="Harvest swap: worth it or not">Catalysts</button>'
    + '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="essences" title="Harvest swap: worth it or not">Essences</button>'
    + '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="delirium" title="Harvest swap: worth it or not">Deli Orbs</button>'
    + '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="fjewels" title="Forbidden Flame / Flesh: what an unidentified one is worth">Forbidden</button>'
    + '<button type="button" class="tab" role="tab" aria-selected="false" data-tab="bosses" title="Is the kill worth the entry cost?">Bosses</button>';
  const built = h.TABS.map(t => '<button '
    + h.tabButtonAttrs(t).map(([k, v]) => `${k}="${escHtml(v)}"`).join(' ')
    + `>${escHtml(t.label)}</button>`).join('');
  assert.equal(built, expected);
});

test('every tab has load and render; only Gems shows the controls bar', () => {
  for (const t of h.TABS) {
    assert.equal(typeof t.load, 'function', t.id);
    assert.equal(typeof t.render, 'function', t.id);
  }
  assert.deepEqual(plain(h.TABS.filter(t => t.controls).map(t => t.id)), ['gems']);
});

// Minimal element stand-in: closest(sel) answers for the selectors given.
const el = matches => ({ closest: sel => matches[sel] || null });

test('gems click handler picks a colour and asks to refocus it', () => {
  const gems = h.TABS.find(t => t.id === 'gems');
  const ui = gems.initUi();
  assert.equal(gems.onClick(el({}), ui), null);
  assert.equal(ui.selected, null);
  assert.equal(gems.onClick(el({ '.crow[data-color]': { dataset: { color: 'b' } } }), ui), '.crow[data-color="b"]');
  assert.equal(ui.selected, 'b');
});

test('boss sort buttons toggle direction and switch keys', () => {
  const bosses = h.TABS.find(t => t.id === 'bosses');
  const ui = bosses.initUi();
  assert.deepEqual(plain(ui), { mode: 'normal', sort: 'profit', dir: -1, open: null });
  const sortBy = key => bosses.onClick(el({ '.bsort[data-sort]': { dataset: { sort: key } } }), ui);
  assert.equal(sortBy('name'), '.bsort[data-sort="name"]');
  assert.deepEqual(plain(ui), { mode: 'normal', sort: 'name', dir: 1, open: null });
  sortBy('name');
  assert.equal(ui.dir, -1);
  sortBy('entry');
  assert.deepEqual(plain(ui), { mode: 'normal', sort: 'entry', dir: -1, open: null });
});

test('boss Normal/Uber switch keeps the sort and asks to refocus', () => {
  const bosses = h.TABS.find(t => t.id === 'bosses');
  const ui = bosses.initUi();
  const pick = mode => bosses.onClick(el({ '.bmode[data-mode]': { dataset: { mode } } }), ui);
  assert.equal(pick('uber'), '.bmode[data-mode="uber"]');
  assert.deepEqual(plain(ui), { mode: 'uber', sort: 'profit', dir: -1, open: null });
  pick('normal');
  assert.equal(ui.mode, 'normal');
});

test('boss accordion toggles in place, one open at a time', () => {
  const bosses = h.TABS.find(t => t.id === 'bosses');
  const ui = bosses.initUi();
  const mk = id => {
    const det = { hidden: true };
    const item = { classList: { on: false, toggle(_, on) { this.on = on; } } };
    return { id, det, item, btn: { dataset: { boss: id }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; },
      getAttribute: () => 'bd-' + id, closest: () => item } };
  };
  const rows = [mk('maven'), mk('sirus')];
  const root = {
    querySelectorAll: () => rows.map(r => r.btn),
    getRootNode: () => ({ getElementById: id => rows.find(r => 'bd-' + r.id === id).det }),
  };
  const click = r => bosses.onClick(el({ '.brow[data-boss]': r.btn }), ui, root);
  assert.equal(click(rows[0]), null);  // no re-render
  assert.equal(ui.open, 'maven');
  assert.deepEqual([rows[0].det.hidden, rows[1].det.hidden], [false, true]);
  assert.equal(rows[0].btn.attrs['aria-expanded'], 'true');
  assert.equal(rows[0].item.classList.on, true);
  click(rows[1]);
  assert.equal(ui.open, 'sirus');
  assert.deepEqual([rows[0].det.hidden, rows[1].det.hidden], [true, false]);
  click(rows[1]);
  assert.equal(ui.open, null);
  assert.deepEqual([rows[0].det.hidden, rows[1].det.hidden], [true, true]);
});

test('tab render returns the status line loadTab shows', async () => {
  const status = {};
  for (const id of ['gems', 'catalysts', 'essences', 'delirium', 'fjewels', 'bosses']) {
    const { tab, view, env, tabUi } = await R.tabInput(id);
    const out = tab.render(view, tabUi, env);
    status[id] = [out.status, out.statusTitle ? out.statusTitle.split('.')[0] : null];
  }
  assert.match(status.gems[0], /^\d+ transfigured gems \u00b7 live poe\.ninja prices$/);
  assert.deepEqual(status.catalysts, ['Swap chances from ~2,000 real swaps recorded by lifewithoutpants_ (YouTube) \u00b7 live poe.ninja prices', null]);
  assert.deepEqual(status.delirium, status.catalysts);
  assert.deepEqual(status.essences, ['Harvest swaps \u00b7 live poe.ninja prices', 'Every essence of the tier is equally likely']);
  assert.deepEqual(status.fjewels, ['Average price per passive \u00b7 live poe.ninja prices', null]);
  assert.deepEqual(status.bosses, ['Drop rates from poewiki \u00b7 live poe.ninja prices', null]);
});

test('UI modules only fill GC on load; the registry follows GC.tabs', () => {
  const env = load();
  // No DOM in the vm, so any DOM access at load would have thrown already.
  // Only loader.js's interceptor channel; navigation listeners come from the entry.
  assert.deepEqual(Object.keys(env.listeners), ['message']);
  assert.equal(env.listeners.message.length, 1);
  assert.deepEqual(plain(Object.keys(env.GC.tabs)), plain(h.TAB_ORDER));
  for (const id of h.TAB_ORDER) assert.equal(env.GC.registry.TAB_BY_ID[id], env.GC.tabs[id], id);
  assert.deepEqual(plain(Object.keys(env.GC.panel).sort()), ['init', 'live', 'mayReopen']);
  assert.equal(env.GC.panel.live(), null);
  assert.equal(env.GC.panel.mayReopen('covens'), true);
});
