'use strict';
// Panel HTML snapshots: Covens fixtures → loader process* → content.js
// render*Html, built as loadTab() builds them (see tests/helpers/render.js).
// They pin the exact markup so restructuring content.js can prove the
// panel is unchanged. Intended changes: `npm run test:update`, review the diff.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('./helpers/render');
const { matchSnapshot } = require('./helpers/snapshot');

const cases = {
  // Gems: default prefs (top 8, level 1 / 0%), best colour selected.
  'gems-default': () => R.gemsHtml(),
  // Another colour picked, top 3, level 20 / 20% prices.
  'gems-blue-top3-lv20q20': () => R.gemsHtml({ selected: 'b', topN: 3, lq: { level: 20, quality: 20 } }),
  // SSF league: no trade site, name links fall back to poe.ninja.
  'gems-ssf-links': () => R.gemsHtml({ selected: 'r', topN: 5, lq: { level: 1, quality: 20 },
    ctx: { leagueName: 'SSF Covens', slug: 'covensssf' } }),
  'catalysts': () => R.harvestHtml('catalysts'),
  'delirium': () => R.harvestHtml('delirium'),
  'essences': () => R.essencesHtml(),
  'fjewels': () => R.fjewelsHtml(),
  'bosses-default': () => R.bossesHtml(),
  'bosses-name-asc': () => R.bossesHtml({ sort: 'name', dir: 1, open: null }),
  'bosses-uber-asc-open-maven': () => R.bossesHtml({ sort: 'uber', dir: 1, open: 'maven' }),
};

for (const [name, build] of Object.entries(cases)) {
  test(`render snapshot: ${name}`, async () => matchSnapshot(name, await build()));
}

// Guards so a snapshot cannot silently pin an empty or error panel.
test('snapshot inputs are real data, not empty states', async () => {
  for (const html of [await R.gemsHtml(), await R.harvestHtml('catalysts'), await R.harvestHtml('delirium'),
    await R.essencesHtml(), await R.fjewelsHtml(), await R.bossesHtml()]) {
    assert.doesNotMatch(html, /class="empty"/);
  }
  const open = await R.bossesHtml({ sort: 'best', dir: -1, open: 'maven' });
  assert.match(open, /<div class="bitem open">/);
  assert.equal((open.match(/<div class="bitem open">/g) || []).length, 1);
  assert.match(await R.gemsHtml({ selected: 'b' }), /class="crow sel" data-color="b"/);
});
