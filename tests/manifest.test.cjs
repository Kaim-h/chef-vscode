// SPDX-License-Identifier: GPL-3.0-only
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const manifest = read('package.json');

test('registers Chef and its file extension', () => {
  const language = manifest.contributes.languages.find(item => item.id === 'chef');
  assert.ok(language);
  assert.ok(language.extensions.includes('.chef'));
  assert.ok(read(language.configuration));
});

test('registers valid snippets for Chef', () => {
  const contribution = manifest.contributes.snippets.find(item => item.language === 'chef');
  assert.ok(contribution);
  const snippets = Object.values(read(contribution.path));
  assert.ok(snippets.length > 0);
  const prefixes = new Set();
  for (const snippet of snippets) {
    assert.equal(typeof snippet.prefix, 'string');
    assert.ok(snippet.prefix.length > 0 && !prefixes.has(snippet.prefix));
    prefixes.add(snippet.prefix);
    assert.ok(typeof snippet.body === 'string' ||
      (Array.isArray(snippet.body) && snippet.body.every(line => typeof line === 'string')));
  }
});

test('keeps the initial example available', () => {
  assert.ok(fs.existsSync(path.join(root, 'examples/sweetened-butter.chef')));
});


test('recipe snippet includes output and linked ingredient placeholders', () => {
  const body = read('snippets/chef.json').Recipe.body;
  assert.ok(body.includes('${2:100} g ${3:sugar}'));
  assert.ok(body.includes('Put ${3} into the mixing bowl.'));
  assert.ok(body.includes('Pour contents of the mixing bowl into the baking dish.'));
  assert.ok(body.includes('Serves 1.'));
});

test('retains GPL-3.0-only and dependency-free scaffold', () => {
  assert.equal(manifest.license, 'GPL-3.0-only');
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.equal(Object.keys(manifest[field] || {}).length, 0);
  }
});

test('registers a native Chef debugger without external executable',()=>{
  const debug=manifest.contributes.debuggers.find(d=>d.type==='chef');
  assert.ok(debug.languages.includes('chef'));
  assert.equal(debug.program,undefined);
  assert.equal(debug.runtime,undefined);
  assert.ok(manifest.contributes.breakpoints.some(b=>b.language==='chef'));
  assert.ok(manifest.contributes.commands.some(c=>c.command==='chef.debugRecipe'));
  assert.ok(manifest.activationEvents.includes('onDebugResolve:chef'));
});


test('ships the approved pixel icon and regenerates it byte-for-byte', () => {
  assert.equal(manifest.icon, 'assets/icon.png');
  const matrix = read('assets/icon-pixels.json');
  const { renderIcon } = require('../scripts/generate-icon.cjs');
  const expected = renderIcon(matrix);
  const actual = fs.readFileSync(path.join(root, manifest.icon));
  assert.deepEqual(actual, expected);
  assert.equal(actual.readUInt32BE(16), 256);
  assert.equal(actual.readUInt32BE(20), 256);
});
