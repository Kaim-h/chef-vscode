// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseDocument } = require('../src/parser/document.ts');

function instructions(body) {
  return parseDocument('Cream.\n\nMethod.\n' + body).recipes[0].sections[0].instructions;
}
const cases = [
  ['Take sugar from refrigerator.', 'take'],
  ['Put brown sugar into the 2nd mixing bowl.', 'put'],
  ['Fold the cream into mixing bowl.', 'fold'],
  ['Add sugar.', 'add'],
  ['Remove sugar from the mixing bowl.', 'remove'],
  ['Combine sugar into the 3rd mixing bowl.', 'combine'],
  ['Divide sugar.', 'divide'],
  ['Add dry ingredients to mixing bowl.', 'addDry'],
  ['Liquefy cream.', 'liquefy'],
  ['Liquify cream.', 'liquefy'],
  ['Liquefy contents of the mixing bowl.', 'liquefyContents'],
  ['Stir for 3 minutes.', 'stir'],
  ['Stir the 2nd mixing bowl for 3 minutes.', 'stir'],
  ['Stir cream into the mixing bowl.', 'stirIngredient'],
  ['Mix well.', 'mix'],
  ['Mix the mixing bowl well.', 'mix'],
  ['Clean mixing bowl.', 'clean'],
  ['Pour contents of the 2nd mixing bowl into the 3rd baking dish.', 'pour'],
  ['Whisk the cream.', 'loopStart'],
  ['Whisk cream.', 'loopStart'],
  ['Beat the sugar until whisked.', 'loopEnd'],
  ['Beat until whisked.', 'loopEnd'],
  ['Set aside.', 'setAside'],
  ['Serve with Warm Sauce.', 'serveWith'],
  ['Refrigerate.', 'refrigerate'],
  ['Refrigerate for 2 hours.', 'refrigerate']
];
for (const [sentence, op] of cases) test(sentence, () => {
  assert.ok(instructions(sentence)[0].candidates.some(c => c.operation === op));
});
test('built-in verbs remain available as loop candidates', () => {
  const result = instructions('Stir the cream. Add the sugar. Liquefy the butter.');
  assert.deepEqual(result.map(i => i.candidates.map(c => c.operation)), [
    ['loopStart'], ['add', 'loopStart'], ['liquefy', 'loopStart']
  ]);
});
test('wrapped operands and utensil ordinals have exact source ranges', () => {
  const body = 'Put brown\r\n sugar into the 2nd mixing bowl. Pour contents of the 2nd mixing bowl into the 3rd baking dish.';
  const source = 'Cream.\n\nMethod.\n' + body;
  const [put, pour] = instructions(body).map(i => i.candidates[0]);
  assert.equal(put.ingredient.text, 'brown\r\n sugar');
  assert.equal(put.bowl.ordinal.text, '2nd');
  assert.equal(pour.dish.ordinal.text, '3rd');
  for (const token of [put.ingredient, put.bowl.ordinal, pour.bowl.ordinal, pour.dish.ordinal])
    assert.equal(source.slice(token.range.start, token.range.end), token.text);
});
test('closing verb and decrement target stay independent', () => {
  const close = instructions('Beat the sugar until whisked.')[0].candidates.find(c => c.operation === 'loopEnd');
  assert.equal(close.verb.text, 'Beat');
  assert.equal(close.ingredient.text, 'sugar');
  assert.equal(close.conjugatedVerb.text, 'whisked');
  assert.equal(instructions('Beat until whisked.')[0].candidates.find(c => c.operation === 'loopEnd').ingredient, undefined);
});
test('unfinished and unrecognized sentences retain original text', () => {
  const result = instructions('?. Put sugar into');
  assert.deepEqual(result.map(i => i.candidates), [[], []]);
  assert.equal(result[1].sentence.terminated, false);
});
test('arithmetic with a destination retains operand and ordinal', () => {
  const add = instructions('Add brown sugar to the 2nd mixing bowl.')[0].candidates.find(c => c.operation === 'add');
  assert.equal(add.ingredient.text, 'brown sugar');
  assert.equal(add.bowl.ordinal.text, '2nd');
});

test('preserve article-bearing names and alternate destination segmentation', () => {
  const add = instructions('Add the sugar to the 2nd mixing bowl.')[0].candidates.filter(c => c.operation === 'add');
  assert.equal(add.length, 2);
  assert.equal(add[0].ingredient.text, 'sugar');
  assert.equal(add[0].ingredientAlternatives[0].text, 'the sugar');
  assert.equal(add[0].bowl.ordinal.text, '2nd');
  assert.equal(add[1].ingredient.text, 'sugar to the 2nd mixing bowl');
  assert.equal(add[1].ingredientAlternatives[0].text, 'the sugar to the 2nd mixing bowl');
  assert.equal(add[1].bowl.ordinal, null);
});
