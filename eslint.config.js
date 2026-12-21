'use strict';
const js = require('@eslint/js');
const globals = require('globals');

// src/ files are classic scripts sharing one global scope, loaded in the
// order the manifest lists them: gen/gems.js → data.js → loader.js →
// ui/format.js, ui/prefs.js, ui/styles.js → content.js.
// gen/data/loader declare bare globals; each file sees those of the files
// before it, read-only. The src/ui/ modules add no bare globals: each is an
// IIFE that fills one key of the shared namespace object `globalThis.GC`
// (GC.format, GC.prefs, GC.styles), so they need no cross-file globals and
// content.js only sees `GC`.
const ro = names => Object.fromEntries(names.map(n => [n, 'readonly']));

// Written by scripts/update_gems.py.
const GEN_GLOBALS = ['GEM_COLORS', 'TRANSFIG_GEMS'];
const DATA_GLOBALS = [
  ...GEN_GLOBALS, 'HARVEST_TABS', 'BOSS_DATA', 'HIGH_ESSENCE_TIERS',
  'COLOR_META', 'HIDDEN_ASCENDANCIES', 'TAB_API_HINT',
];
const LOADER_GLOBALS = [
  'leagueFromUrl', 'resolveLeagueName', 'bustLeague',
  'fetchItems', 'fetchExchange', 'fetchStash', 'fetchLifeforce', 'fetchBossPrices',
  'normalizeExchangeData', 'processGems', 'processHarvest', 'processEssences',
  'processBoss', 'processFJewels',
];
// The UI namespace filled by src/ui/*.js.
const UI_GLOBALS = ['GC'];
// Defined only by tests/helpers/load.js (content.js test hook).
const TEST_HOOK = { __GC_TEST__: 'readonly' };

const browser = { ...globals.browser, ...globals.webextensions };

module.exports = [
  { ignores: ['node_modules/', '.outputs/', 'preview/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: browser },
    // `catch (e) { /* ignore */ }` is the house style for best-effort calls.
    rules: { 'no-unused-vars': ['error', { caughtErrors: 'none' }] },
  },
  {
    // Top-level declarations here are the API of the file, used by later scripts.
    files: ['src/gen/gems.js', 'src/data.js', 'src/loader.js'],
    rules: { 'no-unused-vars': ['error', { vars: 'local', caughtErrors: 'none' }] },
  },
  { files: ['src/data.js'], languageOptions: { globals: { ...browser, ...ro(GEN_GLOBALS) } } },
  { files: ['src/loader.js'], languageOptions: { globals: { ...browser, ...ro(DATA_GLOBALS) } } },
  { files: ['src/content.js'], languageOptions: { globals: { ...browser, ...ro(DATA_GLOBALS), ...ro(LOADER_GLOBALS), ...ro(UI_GLOBALS), ...TEST_HOOK } } },
  {
    files: ['tests/**/*.js', 'scripts/**/*.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: globals.node },
  },
];
