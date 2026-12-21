'use strict';
const js = require('@eslint/js');
const globals = require('globals');

// src/ files are classic scripts sharing one global scope, loaded in the
// order the manifest lists them: gen/gems.js → data.js → loader.js →
// ui/format.js, ui/prefs.js, ui/styles.js → ui/html.js →
// ui/tabs/gems.js, ui/tabs/harvest.js, ui/tabs/fjewels.js, ui/tabs/bosses.js →
// ui/registry.js → ui/panel.js → content.js.
// gen/data/loader declare bare globals; each file sees those of the files
// before it, read-only. The src/ui/ modules add no bare globals: each is an
// IIFE that fills keys of the shared namespace object `globalThis.GC`
// (GC.format, GC.prefs, GC.styles, GC.html, GC.tabs, GC.tabHtml,
// GC.registry, GC.panel) and reads the GC keys of the files before it.
// Each src/ui/ file below is given exactly the data/loader globals it uses.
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
// The UI namespace filled by src/ui/*.js (content.js only reads it).
const UI_GLOBALS = ['GC'];
// Data/loader globals per src/ui/ file (each IIFE gets GC as a parameter).
const UI_FILE_GLOBALS = {
  'src/ui/html.js': ['COLOR_META'],
  'src/ui/tabs/gems.js': ['COLOR_META', 'fetchItems', 'fetchExchange', 'normalizeExchangeData', 'processGems'],
  'src/ui/tabs/harvest.js': ['HARVEST_TABS', 'fetchItems', 'fetchExchange', 'fetchLifeforce', 'processHarvest', 'processEssences'],
  'src/ui/tabs/fjewels.js': ['HIDDEN_ASCENDANCIES', 'fetchItems', 'fetchStash', 'processFJewels'],
  'src/ui/tabs/bosses.js': ['BOSS_DATA', 'fetchBossPrices', 'processBoss'],
  'src/ui/panel.js': ['TAB_API_HINT', 'leagueFromUrl', 'resolveLeagueName', 'bustLeague'],
};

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
  ...Object.entries(UI_FILE_GLOBALS).map(([file, names]) => {
    const unknown = names.filter(n => !DATA_GLOBALS.includes(n) && !LOADER_GLOBALS.includes(n));
    if (unknown.length) throw new Error(`${file}: not a data/loader global: ${unknown.join(', ')}`);
    return { files: [file], languageOptions: { globals: { ...browser, ...ro(names) } } };
  }),
  { files: ['src/content.js'], languageOptions: { globals: { ...browser, ...ro(['leagueFromUrl']), ...ro(UI_GLOBALS) } } },
  {
    files: ['tests/**/*.js', 'scripts/**/*.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: globals.node },
  },
];
