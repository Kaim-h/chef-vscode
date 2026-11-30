// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseDocument } = require('../src/parser/document.ts');
const { resolveDocument } = require('../src/semantic/references.ts');
function model(source) { return resolveDocument(parseDocument(source)); }
function candidate(instruction, op) { return instruction.candidates.find(c => c.interpretation.operation === op); }

test('wrapped reference resolves to effective declaration with original offsets', () => {
  const source = 'Cream.\r\n\r\nIngredients.\r\n2 brown sugar\r\n3 g brown sugar\r\n\r\nMethod.\r\nPut brown\r\n sugar into the mixing bowl.';
  const result = model(source);
  const ref = candidate(result.recipes[0].instructions[0], 'put').ingredient;
  assert.equal(ref.status, 'unique');
  assert.equal(ref.matches[0].symbol.effective.initialValue.text, '3');
  const { token } = ref.matches[0];
  assert.equal(source.slice(token.range.start, token.range.end), 'brown\r\n sugar');
});

test('article alternatives preserve distinct targets', () => {
  const result = model('Cream.\n\nIngredients.\n2 sugar\n3 the sugar\n\nMethod.\nAdd the sugar.');
  const instruction = result.recipes[0].instructions[0];
  for (const op of ['add', 'loopStart']) {
    const ref = candidate(instruction, op).ingredient;
    assert.equal(ref.status, 'ambiguous');
    assert.deepEqual(ref.matches.map(m => m.symbol.name), ['sugar', 'the sugar']);
  }
});

test('article-bearing name can be the only declared target', () => {
  const result = model('Cream.\n\nIngredients.\n2 the sugar\n\nMethod.\nPut the sugar into the mixing bowl.');
  const ref = candidate(result.recipes[0].instructions[0], 'put').ingredient;
  assert.equal(ref.status, 'unique');
  assert.equal(ref.matches[0].token.text, 'the sugar');
});

test('missing declaration differs from undefined initial value', () => {
  const result = model('Cream.\n\nIngredients.\nsugar\n\nMethod.\nTake sugar from refrigerator. Add eggs.');
  const [take, add] = result.recipes[0].instructions;
  assert.equal(candidate(take, 'take').ingredient.status, 'unique');
  assert.equal(candidate(take, 'take').ingredient.matches[0].symbol.effective.initialValue, null);
  assert.equal(candidate(add, 'add').ingredient.status, 'missing');
});

test('forward calls and recursion bind without traversing the call graph', () => {
  const result = model('Cream.\n\nMethod.\nServe with warm sauce.\n\nWarm Sauce.\n\nMethod.\nServe with Warm Sauce. Serve with Cream.');
  const [main, sauce] = result.recipes;
  assert.equal(candidate(main.instructions[0], 'serveWith').recipe.matches[0].symbol, sauce.scope);
  assert.equal(candidate(sauce.instructions[0], 'serveWith').recipe.matches[0].symbol, sauce.scope);
  assert.equal(candidate(sauce.instructions[1], 'serveWith').recipe.matches[0].symbol, main.scope);
});

test('duplicate and missing recipe targets remain explicit', () => {
  const result = model('Cream.\n\nMethod.\nServe with Sauce. Serve with Missing.\n\nSauce.\n\nMethod.\nRefrigerate.\n\nsauce.\n\nMethod.\nRefrigerate.');
  const [duplicate, missing] = result.recipes[0].instructions;
  assert.equal(candidate(duplicate, 'serveWith').recipe.status, 'ambiguous');
  assert.equal(candidate(duplicate, 'serveWith').recipe.matches.length, 2);
  assert.equal(candidate(missing, 'serveWith').recipe.status, 'missing');
});

test('unknown and incomplete sentences remain in the model', () => {
  const result = model('Cream.\n\nMethod.\n?. Put sugar into');
  assert.deepEqual(result.recipes[0].instructions.map(i => i.candidates), [[], []]);
});

test('different arithmetic destination candidates bind independently', () => {
  const result = model('Cream.\n\nIngredients.\n2 sugar to the 2nd mixing bowl\n\nMethod.\nAdd sugar to the 2nd mixing bowl.');
  const adds = result.recipes[0].instructions[0].candidates.filter(c => c.interpretation.operation === 'add');
  assert.deepEqual(adds.map(c => c.ingredient.status), ['missing', 'unique']);
  assert.equal(adds[1].interpretation.bowl.ordinal, null);
});
