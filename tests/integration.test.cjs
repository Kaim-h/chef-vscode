// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseDocument } = require('../src/parser/document.ts');

const recipe = [
  'Spiced Cream.', '', 'Prepare the cream gently.', '', 'Ingredients.',
  '2 eggs', '3 pinches cinnamon', '100 ml cream', '1 level teaspoon sugar', '',
  'Cooking time: 5 minutes.', '', 'Method.',
  'Whisk the eggs. Stir the sugar. Put cream into',
  'the 2nd mixing bowl. Serve with Cinnamon Sauce.',
  'Beat the sugar until stirred. Beat the eggs until whisked.',
  'Pour contents of the 2nd mixing bowl into the 1st baking dish.', '',
  'Serves 1.', '', 'Cinnamon Sauce.', '', 'Ingredients.', '3 g cinnamon', '',
  'Method.', 'Put cinnamon into the mixing bowl. Refrigerate.'
].join('\r\n');

function verifyRanges(node, source, parent = {start: 0, end: source.length}) {
  if (node === null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) verifyRanges(child, source, parent);
    return;
  }
  const range = node.range ?? parent;
  assert.ok(Number.isInteger(range.start) && Number.isInteger(range.end));
  assert.ok(parent.start <= range.start && range.start <= range.end && range.end <= parent.end);
  if (typeof node.text === 'string') assert.equal(source.slice(range.start, range.end), node.text);
  for (const [key, value] of Object.entries(node)) {
    if (key === 'fullRange') {
      // Physical line terminators can extend beyond the content range.
      assert.equal(value.start, range.start);
      assert.ok(value.end >= range.end && value.end <= source.length);
    } else if (key !== 'range') verifyRanges(value, source, range);
  }
}

test('whole recipe with auxiliary, wrapped method and nested loop candidates', () => {
  const doc = parseDocument(recipe);
  assert.deepEqual(doc.issues, []);
  assert.deepEqual(doc.recipes.map(r => r.title), ['Spiced Cream', 'Cinnamon Sauce']);
  const method = doc.recipes[0].sections.find(s => s.kind === 'method');
  assert.equal(method.instructions.length, 7);
  const operations = ['loopStart', 'loopStart', 'put', 'serveWith', 'loopEnd', 'loopEnd', 'pour'];
  for (const [index, operation] of operations.entries())
    assert.ok(method.instructions[index].candidates.some(c => c.operation === operation));
  assert.equal(method.instructions[3].candidates.find(c => c.operation === 'serveWith').recipe.text, 'Cinnamon Sauce');
  verifyRanges(doc, recipe);
});

test('every prefix of a representative document is recoverable', () => {
  for (let end = 0; end <= recipe.length; end++) {
    const source = recipe.slice(0, end);
    verifyRanges(parseDocument(source), source);
  }
});

test('unknown complete and incomplete sentences do not erase subsequent recipes', () => {
  const source = 'Cream.\n\nMethod.\n?. Stir for\n\nSauce.\n\nMethod.\nRefrigerate.';
  const doc = parseDocument(source);
  assert.equal(doc.recipes.length, 2);
  assert.deepEqual(doc.recipes[0].sections[0].instructions.map(i => i.candidates), [[], []]);
  assert.equal(doc.recipes[1].sections[0].instructions[0].candidates[0].operation, 'refrigerate');
  verifyRanges(doc, source);
});
