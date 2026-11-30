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
