// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseDocument } = require('../src/parser/document.ts');

test('ingredient measures and optional values preserve lexemes and ranges', () => {
  const source = 'Custard.\r\n\r\nIngredients.\r\n  001 g brown sugar\r\nml cream\r\n2 cups flour\r\n3 heaped teaspoons cocoa\r\nsalt\r\n0 l water\r\n100 fg saffron\r\n4 g brown sugar\r\n\r\nMethod.\r\nRefrigerate.';
  const doc = parseDocument(source);
  assert.deepEqual(doc.issues, []);
  const entries = doc.recipes[0].sections[0].ingredients;
  assert.deepEqual(entries.map(e => [e.name.text, e.initialValue?.text ?? null, e.measureKind]), [
    ['brown sugar', '001', 'dry'], ['cream', null, 'liquid'], ['flour', '2', 'ambiguous'],
    ['cocoa', '3', 'dry'], ['salt', null, 'unspecified'], ['water', '0', 'liquid'],
    ['fg saffron', '100', 'unspecified'], ['brown sugar', '4', 'dry']
  ]);
  assert.equal(entries[3].modifier.text, 'heaped');
  for (const entry of entries) for (const part of [entry.name, entry.initialValue, entry.measure, entry.modifier])
    if (part) assert.equal(source.slice(part.range.start, part.range.end), part.text);
});

test('metadata includes optional gas mark and exact source ranges', () => {
  const source = 'Custard.\n\nCooking time: 1 hour.\n\nPre-heat oven to 180 degrees Celsius (gas mark 4).\n\nMethod.\nRefrigerate.\n\nServes 2.';
  const doc = parseDocument(source);
  assert.deepEqual(doc.issues, []);
  const [time, oven, , serves] = doc.recipes[0].sections.map(s => s.metadata);
  assert.equal(time.amount.text, '1');
  assert.equal(time.unit.text, 'hour');
  assert.equal(oven.temperature.text, '180');
  assert.equal(oven.gasMark.text, '4');
  assert.equal(serves.count.text, '2');
  for (const part of [time.amount, time.unit, oven.temperature, oven.gasMark, serves.count])
    assert.equal(source.slice(part.range.start, part.range.end), part.text);
});

test('incomplete declaration and metadata are preserved for recovery', () => {
  const doc = parseDocument('Custard.\n\nIngredients.\n12 g\n\nCooking time: 5\n\nMethod.\nRefrigerate.\n\nServes');
  assert.deepEqual(doc.issues.map(i => i.code), ['missing-ingredient-name', 'incomplete-metadata', 'incomplete-metadata']);
  assert.equal(doc.recipes[0].sections[0].ingredients[0].name, null);
  assert.equal(doc.recipes[0].sections[1].metadata, null);
});

test('large integer values are not rounded and standalone modifier words can be names', () => {
  const doc = parseDocument('Custard.\n\nIngredients.\n9007199254740993 sugar\nlevel\n\nMethod.\nRefrigerate.');
  assert.deepEqual(doc.issues, []);
  const entries = doc.recipes[0].sections[0].ingredients;
  assert.equal(entries[0].initialValue.text, '9007199254740993');
  assert.equal(entries[1].name.text, 'level');
});
