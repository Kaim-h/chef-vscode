// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseDocument } = require('../src/parser/document.ts');
const { buildSymbols, lookupIngredient, lookupRecipe } = require('../src/semantic/symbols.ts');

function index(source) { return buildSymbols(parseDocument(source)); }

test('latest declaration replaces value and measure but retains history', () => {
  const source = 'Cream.\n\nIngredients.\n2 g sugar\n3 ml sugar\nsugar\n\nMethod.\nRefrigerate.';
  const scope = index(source).recipes[0];
  const result = lookupIngredient(scope, 'sugar');
  assert.equal(result.status, 'unique');
  assert.equal(result.symbol.declarations.length, 3);
  assert.equal(result.symbol.effective.initialValue, null);
  assert.equal(result.symbol.effective.measureKind, 'unspecified');
  assert.equal(result.symbol.effective, result.symbol.declarations[2]);
  for (const decl of result.symbol.declarations)
    assert.equal(source.slice(decl.name.range.start, decl.name.range.end), 'sugar');
});

test('ingredients are recipe-local, including identical names', () => {
  const symbols = index('Cream.\n\nIngredients.\n2 sugar\n3 eggs\n\nMethod.\nServe with Sauce.\n\nSauce.\n\nIngredients.\n4 sugar\n\nMethod.\nRefrigerate.');
  const [main, sauce] = symbols.recipes;
  assert.equal(lookupIngredient(main, 'sugar').symbol.effective.initialValue.text, '2');
  assert.equal(lookupIngredient(sauce, 'sugar').symbol.effective.initialValue.text, '4');
  assert.equal(lookupIngredient(sauce, 'eggs').status, 'missing');
});

test('normalize method whitespace without assuming ingredient case folding', () => {
  const scope = index('Cream.\n\nIngredients.\n2 brown sugar\n3 Brown sugar\n\nMethod.\nRefrigerate.').recipes[0];
  assert.equal(lookupIngredient(scope, 'brown\r\n sugar').symbol.effective.initialValue.text, '2');
  assert.equal(lookupIngredient(scope, 'Brown sugar').symbol.effective.initialValue.text, '3');
  assert.equal(lookupIngredient(scope, 'BROWN SUGAR').status, 'missing');
});

test('recipe lookup permits forward, recursive and differently capitalized references', () => {
  const symbols = index('Cream.\n\nMethod.\nServe with warm sauce.\n\nWarm Sauce.\n\nMethod.\nServe with Warm Sauce.');
  assert.equal(lookupRecipe(symbols, 'warm\n sauce').symbol, symbols.recipes[1]);
  assert.equal(lookupRecipe(symbols, 'Warm Sauce').symbol, symbols.recipes[1]);
  assert.equal(lookupRecipe(symbols, 'Cream').symbol, symbols.recipes[0]);
  assert.equal(lookupRecipe(symbols, 'Unknown').status, 'missing');
});

test('duplicate recipe titles remain ambiguous, not silently overwritten', () => {
  const symbols = index('Cream.\n\nMethod.\nRefrigerate.\n\nSauce.\n\nMethod.\nRefrigerate.\n\nsauce.\n\nMethod.\nRefrigerate.');
  const result = lookupRecipe(symbols, 'Sauce');
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual(result.symbols, symbols.recipes.slice(1));
});

test('unnamed declarations and missing titles do not create named symbols', () => {
  const symbols = index('Ingredients.\n2 g\n\nMethod.\nRefrigerate.');
  assert.equal(symbols.recipes.length, 1);
  assert.equal(symbols.recipes[0].ingredients.size, 0);
  assert.equal(symbols.byTitle.size, 0);
});
