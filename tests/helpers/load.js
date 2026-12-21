'use strict';
// Loads the content scripts of manifest.json (in manifest order) into one vm
// context with minimal browser stubs. The entry src/content.js has side
// effects (DOM, navigation) and only runs on request (opts.content).
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const ENTRY = 'src/content.js';
// The isolated-world content scripts, in the order the browser injects them.
const MANIFEST_JS = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'))
  .content_scripts.find(cs => !cs.world).js;
// Everything before the entry: data globals, loader globals, GC.* UI modules.
const MODULES = MANIFEST_JS.filter(f => f !== ENTRY);
const FIXTURES = path.join(ROOT, 'tests', 'fixtures', 'covens');

function fixture(name) {
  return JSON.parse(fs.readFileSync(path.join(FIXTURES, name), 'utf8'));
}

// Default fetch stub: serves Covens fixtures by URL.
function fixtureFetch(url) {
  let file = null;
  if (url.includes('/data/index-state')) file = 'index-state.json';
  else {
    const m = url.match(/[?&]type=([^&]+)/);
    const t = m ? decodeURIComponent(m[1]) : '';
    if (url.includes('/exchange/')) file = `exchange_${t}.json`;
    else if (url.includes('/stash/')) file = `stash_${t}.json`;
  }
  if (!file || !fs.existsSync(path.join(FIXTURES, file))) {
    return { ok: false, status: 404, json: async () => ({}) };
  }
  const body = fixture(file);
  return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)) };
}

/**
 * opts.pathname  – location.pathname (default covens skill-gems page)
 * opts.fetch     – async (url, init) => response; default serves fixtures
 * opts.console   – console stub (default silent; opts.verbose → real console)
 * opts.localStorage – page localStorage stub (default: absent, as in a sandbox)
 * opts.content   – also run src/content.js with its __GC_TEST__ hook; the
 *                  tab registry and HTML builders come back as `ui`
 * Returns { ctx, run(code), fetchCalls, listeners, post(data), GC, ui }
 *   GC – the shared UI namespace (GC.format, GC.styles, GC.prefs)
 */
function load(opts = {}) {
  const fetchCalls = [];
  const listeners = {};
  const impl = opts.fetch || fixtureFetch;
  const location = { pathname: opts.pathname || '/poe1/economy/covens/skill-gems', origin: 'https://poe.ninja' };
  const window = {
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    postMessage() {},
  };
  const quiet = { log() {}, warn() {}, error() {}, info() {} };
  const ctx = {
    window, location,
    console: opts.console || (opts.verbose ? console : quiet),
    fetch: async (url, init) => { fetchCalls.push(url); return impl(url, init); },
    setTimeout, clearTimeout, AbortController, Promise, Date, Math, JSON,
  };
  if (opts.localStorage) ctx.localStorage = opts.localStorage;
  // content.js returns right after filling the hook, before any DOM access.
  if (opts.content) ctx.__GC_TEST__ = {};
  vm.createContext(ctx);
  const files = MODULES.concat(opts.content ? [ENTRY] : []);
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  const run = code => vm.runInContext(code, ctx);
  // Simulate a message posted by interceptor.js (same window, same origin).
  // `from` overrides source/origin to simulate a foreign frame.
  const post = (data, from = {}) => (listeners.message || []).forEach(fn => fn({
    data, source: 'source' in from ? from.source : window, origin: from.origin || location.origin,
  }));
  return { ctx, run, fetchCalls, listeners, post, location, GC: ctx.GC, ui: ctx.__GC_TEST__ };
}

// Plain-JSON copy (objects created inside the vm have foreign prototypes,
// which breaks assert.deepStrictEqual).
function plain(v) { return JSON.parse(JSON.stringify(v)); }

module.exports = { load, fixture, fixtureFetch, plain, ROOT, MANIFEST_JS, MODULES, ENTRY };
