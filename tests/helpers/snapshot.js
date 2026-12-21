'use strict';
// Minimal file snapshots, no dependencies. Each case is one
// tests/snapshots/<name>.html file; `npm run test:update` (or
// UPDATE_SNAPSHOTS=1) writes them instead of comparing.
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { ROOT } = require('./load');

const DIR = path.join(ROOT, 'tests', 'snapshots');
// npm sets npm_lifecycle_event for the script and its children, which keeps
// `npm run test:update` working under cmd.exe (no inline env vars there).
const UPDATE = process.env.UPDATE_SNAPSHOTS === '1' || process.env.npm_lifecycle_event === 'test:update';

// One line per block-level tag so a diff points at the changed row. Purely a
// test-side view: the rendered string itself is compared, just split up.
function pretty(html) {
  return html.replace(/<(div|button|table|thead|tbody|tr|a)\b/g, '\n<$1').replace(/^\n/, '') + '\n';
}

function matchSnapshot(name, html) {
  assert.equal(typeof html, 'string', `${name}: render did not return a string`);
  const file = path.join(DIR, name + '.html');
  const actual = pretty(html);
  if (UPDATE) {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(file, actual);
    return;
  }
  assert.ok(fs.existsSync(file), `missing snapshot ${path.relative(ROOT, file)} \u2014 run \`npm run test:update\``);
  // CRLF → LF in case a Windows checkout converted the file.
  const expected = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(actual, expected, `${name}: HTML differs from ${path.relative(ROOT, file)} (UPDATE_SNAPSHOTS=1 to accept)`);
}

module.exports = { matchSnapshot, pretty };
