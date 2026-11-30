// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseDocument } = require('../src/parser/document.ts');

test('parse complete recipe with prose, ingredients, metadata and wrapped method', () => {
  const source = ['Honeyed Cream.', '', 'A modest preparation.', '', 'Ingredients.',
    '100 ml cream', '2 eggs', '', 'Cooking time: 15 minutes.', '',
    'Pre-heat oven to 180 degrees Celsius.', '', 'Method.',
    'Put cream into', 'the mixing bowl. Add eggs.', '', 'Serves 1.'].join('\r\n');
  const doc = parseDocument(source);
  assert.deepEqual(doc.issues, []);
  assert.equal(doc.recipes.length, 1);
  const recipe = doc.recipes[0];
  assert.equal(recipe.title, 'Honeyed Cream');
  assert.equal(source.slice(recipe.titleRange.start, recipe.titleRange.end), recipe.title);
  assert.deepEqual(recipe.sections.map(s => s.kind), ['ingredients', 'cookingTime', 'oven', 'method', 'serves']);
  assert.deepEqual(recipe.sections[0].lines.map(l => l.text), ['100 ml cream', '2 eggs']);
  assert.deepEqual(recipe.sections[3].sentences.map(s => s.text), ['Put cream into\r\nthe mixing bowl.', 'Add eggs.']);
  assert.equal(source.slice(recipe.range.start, recipe.range.end), source);
  assert.equal(source.slice(recipe.prose[0].start, recipe.prose[0].end), 'A modest preparation.');
});

test('auxiliary recipes may omit ingredients and Serves', () => {
  const doc = parseDocument('Stock.\n\nMethod.\nServe with sauce.\n\nSauce.\n\nMethod.\nRefrigerate.');
  assert.deepEqual(doc.issues, []);
  assert.deepEqual(doc.recipes.map(r => r.title), ['Stock', 'Sauce']);
  assert.ok(doc.recipes.every(r => r.sections.length === 1));
});

test('recover missing title, unfinished sentence and duplicate sections', () => {
  const doc = parseDocument('Method.\nPut sugar into\n\nMethod.\nRefrigerate.');
  assert.deepEqual(doc.issues.map(i => i.code), ['missing-title', 'incomplete-sentence', 'duplicate-section']);
  assert.equal(doc.recipes[0].sections[0].sentences[0].terminated, false);
  assert.equal(doc.recipes[0].sections.length, 2);
});

test('recover incomplete title and missing method', () => {
  assert.deepEqual(parseDocument('Unfinished recipe').issues.map(i => i.code), ['incomplete-title', 'missing-method']);
  assert.deepEqual(parseDocument(' \n').recipes, []);
});

test('retain an empty Method header without inventing instructions', () => {
  const doc = parseDocument('Stock.\n\nMethod.\n');
  assert.deepEqual(doc.recipes[0].sections[0].sentences, []);
});

test('retain out-of-order and duplicate sections for later diagnostics', () => {
  const doc = parseDocument('Stock.\n\nMethod.\nRefrigerate.\n\nIngredients.\n2 stock');
  assert.deepEqual(doc.issues.map(i => i.code), ['section-order']);
  assert.equal(doc.recipes[0].sections.length, 2);
});

test('recover section headers missing their period', () => {
  const doc = parseDocument('Cream.\n\nIngredients\n2 sugar\n\nMethod\nRefrigerate.');
  assert.deepEqual(doc.issues.map(i => i.code), ['incomplete-header', 'incomplete-header']);
  assert.equal(doc.recipes[0].sections[0].ingredients[0].name.text, 'sugar');
  assert.equal(doc.recipes[0].sections[1].instructions[0].candidates[0].operation, 'refrigerate');
});
test('retain unexpected metadata body without silently accepting it', () => {
  const doc = parseDocument('Cream.\n\nCooking time: 2 minutes.\nextra\n\nMethod.\nRefrigerate.');
  assert.deepEqual(doc.issues.map(i => i.code), ['unexpected-section-body']);
  assert.equal(doc.recipes[0].sections[0].lines[0].text, 'extra');
});
