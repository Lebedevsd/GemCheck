'use strict';
// The content-script order lives in manifest.json; scripts/pack.py FILES and
// scripts/preview_server.py SCRIPTS repeat it by hand. Keep them in step.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT } = require('./helpers/load');

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
// Every manifest content script, in injection order (MAIN world first).
const manifestJs = manifest.content_scripts.flatMap(cs => cs.js);

// The string literals of a Python list assignment: NAME = [ ... ]
function pyList(file, name) {
  const m = read(file).match(new RegExp(`^${name} = \\[([\\s\\S]*?)\\]`, 'm'));
  assert.ok(m, `${name} not found in ${file}`);
  return [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map(x => x[1]);
}

function srcFiles(dir = 'src') {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(e => {
    const rel = `${dir}/${e.name}`;
    return e.isDirectory() ? srcFiles(rel) : rel.endsWith('.js') ? [rel] : [];
  });
}

test('pack.py ships every src file, content scripts in manifest order', () => {
  const files = pyList('scripts/pack.py', 'FILES');
  assert.deepEqual(files.filter(f => manifestJs.includes(f)), manifestJs);
  for (const f of srcFiles()) assert.ok(files.includes(f), `${f} missing from pack.py FILES`);
});

test('preview_server.py loads the content scripts in manifest order', () => {
  const scripts = pyList('scripts/preview_server.py', 'SCRIPTS').filter(s => s.startsWith('/src/'));
  assert.deepEqual(scripts, manifestJs.map(f => '/' + f));
});

test('the entry src/content.js is the last isolated-world script', () => {
  const { MANIFEST_JS, ENTRY } = require('./helpers/load');
  assert.equal(MANIFEST_JS[MANIFEST_JS.length - 1], ENTRY);
});
