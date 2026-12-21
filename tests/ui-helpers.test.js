'use strict';
// Pure formatting helpers of src/content.js, loaded through its test hook.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT } = require('./helpers/load');

function helpers() {
  const ctx = { __GC_TEST__: {}, location: { pathname: '/' }, JSON, Math, console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'content.js'), 'utf8'), ctx, { filename: 'content.js' });
  return ctx.__GC_TEST__;
}

const h = helpers();
const MINUS = '\u2212';

test('fmtSigned uses a real minus sign and a plus for gains', () => {
  assert.equal(h.fmtSigned(1.18), '+1.2c');
  assert.equal(h.fmtSigned(-367.7), MINUS + '368c');
  assert.equal(h.fmtSigned(0), '+0.0c');
  assert.equal(h.fmtSigned(null), '\u2014');
  assert.equal(h.fmtC(1400), '1.4kc');
  assert.equal(h.fmtC(0.04), '0.04c');
  assert.equal(h.fmtC(-3.4), MINUS + '3.4c');
});

test('fmtD and fmtTrend', () => {
  assert.equal(h.fmtD(26.47), '26.5\u00a0div');
  assert.equal(h.fmtD(768.2), '768\u00a0div');
  assert.equal(h.fmtD(0.061), '0.06\u00a0div');
  assert.equal(h.fmtTrend(18.51), '\u25B2\u00a019%');
  assert.equal(h.fmtTrend(-10.2), '\u25BC\u00a010%');
  assert.equal(h.fmtTrend(0.2), '\u2013\u00a00%');
  assert.equal(h.fmtTrend(null), '');
  assert.equal(h.oneIn(3 / 88), 29);
  assert.equal(h.shortLifeforce('Vivid Crystallised Lifeforce'), 'Vivid Lifeforce');
});

test('tradeUrl builds a trade search from poe.ninja tradeFilter', () => {
  const tf = { query: { type: { option: 'Frostblink', discriminator: 'alt_x' },
    filters: { misc_filters: { filters: { gem_level: { min: 1 } } } } } };
  const url = h.tradeUrl('Hardcore Covens', tf);
  assert.ok(url.startsWith('https://www.pathofexile.com/trade/search/Hardcore%20Covens?q='));
  const q = JSON.parse(decodeURIComponent(url.split('?q=')[1]));
  assert.deepEqual(JSON.parse(JSON.stringify(q.query.type)), { option: 'Frostblink', discriminator: 'alt_x' });
  assert.equal(q.query.filters.misc_filters.filters.gem_level.max, 1);
  assert.equal(q.query.filters.misc_filters.filters.corrupted.option, 'false');
  assert.equal(q.query.filters.misc_filters.filters.quality.max, 0, '0% quality pinned');
  const tf20 = { query: { type: { option: 'Frostblink' }, filters: { misc_filters: { filters: { quality: { min: 20 } } } } } };
  const q20 = JSON.parse(decodeURIComponent(h.tradeUrl('Covens', tf20).split('?q=')[1]));
  assert.deepEqual(JSON.parse(JSON.stringify(q20.query.filters.misc_filters.filters.quality)), { min: 20 });
  assert.equal(tf.query.filters.misc_filters.filters.gem_level.max, undefined, 'input not mutated');
  assert.equal(h.tradeUrl('SSF Covens', tf), null);
  assert.equal(h.tradeUrl(null, tf), null);
  assert.equal(h.tradeUrl('Covens', null), null);
  assert.equal(h.ninjaGemUrl('covens', 'frostblink-of-wintry-blast'),
    'https://poe.ninja/poe1/economy/covens/skill-gems/frostblink-of-wintry-blast');
});

test('friendlyError turns loader errors into a next step', () => {
  assert.match(h.friendlyError(new Error('HTTP 503')), /error 503\). Try again in a minute\./);
  assert.match(h.friendlyError(new Error('No data from stash API. Make sure you are logged in to poe.ninja.')), /Sign in to poe\.ninja/);
  assert.equal(h.friendlyError(new Error('No data returned for SkillGem / covens')), 'poe.ninja has no prices for this league yet.');
  assert.match(h.friendlyError(new Error('boom')), /Press Refresh to try again/);
  assert.equal(h.otherTheme('exalted'), 'vaal');
  assert.equal(h.otherTheme('vaal'), 'exalted');
});
