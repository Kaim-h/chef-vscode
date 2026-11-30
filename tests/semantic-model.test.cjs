// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { analyzeDocument } = require('../src/semantic/model.ts');

const source = [
  'Cream.', '', 'Ingredients.', '3 eggs', '2 sugar', '1 cream', '',
  'Method.', 'Whisk the eggs. Stir the sugar. Set aside.',
  'Beat the cream until stirred. Beat the eggs until whisked.',
  'Add sugar. Serve with Sauce.', '', 'Sauce.', '', 'Ingredients.',
  '4 sugar', '', 'Method.', 'Put sugar into mixing bowl. Refrigerate.'
].join('\r\n');

test('whole-document analysis preserves recipe scopes, loop structure and call targets', () => {
  const model = analyzeDocument(source);
  assert.deepEqual(model.document.issues, []);
  const [main, sauce] = model.recipes;
  assert.equal(main.paths.length, 1);
  assert.equal(main.instructions[5].context, 'balanced');
  assert.deepEqual(main.instructions[5].preferred.map(c => c.interpretation.operation), ['add']);
  assert.equal(main.paths[0].exits[0].opening, 1);
  assert.deepEqual(main.paths[0].pairs.map(p => [p.opening, p.closing]), [[1,3],[0,4]]);
  assert.equal(main.paths[0].pairs[0].decrement.ingredient.matches[0].symbol.name, 'cream');
  assert.equal(main.instructions[6].preferred[0].recipe.matches[0].symbol, sauce.selection.references.scope);
  assert.equal(sauce.instructions[0].preferred[0].ingredient.matches[0].symbol.effective.initialValue.text, '4');
  for (const recipe of model.recipes) for (const instruction of recipe.instructions)
    for (const candidate of instruction.preferred)
      for (const ref of [candidate.ingredient, candidate.recipe])
        for (const token of ref?.tokens ?? [])
          assert.equal(source.slice(token.range.start, token.range.end), token.text);
});

test('every prefix remains analyzable without throwing', () => {
  for (let end = 0; end <= source.length; end++)
    assert.ok(analyzeDocument(source.slice(0, end)).recipes.length >= 0);
});

test('broken and incomplete structures do not narrow local evidence', () => {
  const prefix = 'Cream.\n\nIngredients.\n2 sugar\n\nMethod.\n';
  const broken = analyzeDocument(prefix + 'Set aside. Add sugar.').recipes[0];
  assert.equal(broken.instructions[1].context, 'recovery');
  assert.equal(broken.instructions[1].preferred.length, 2);
  const incomplete = analyzeDocument(prefix + 'Add sugar. Beat until').recipes[0];
  assert.equal(incomplete.instructions[0].context, 'unavailable');
  assert.equal(incomplete.instructions[0].preferred.length, 2);
});

test('bounded work falls back to local evidence without claiming uniqueness', () => {
  const result = analyzeDocument('Cream.\n\nIngredients.\n2 sugar\n\nMethod.\nAdd sugar. Add sugar.',
    { maxWork: 2 }).recipes[0];
  assert.equal(result.loops.truncated, true);
  assert.equal(result.instructions[0].context, 'unavailable');
  assert.equal(result.instructions[0].preferred.length, 2);
});

test('long deterministic methods fit a linear work budget', () => {
  const count = 2000;
  const result = analyzeDocument('Cream.\n\nMethod.\n' + 'Refrigerate. '.repeat(count),
    { maxWork: count }).recipes[0];
  assert.equal(result.loops.truncated, false);
  assert.equal(result.paths.length, 1);
  assert.equal(result.paths[0].choices.length, count);
});

test('custom morphology evidence is accepted without a dictionary dependency', () => {
  const result = analyzeDocument('Cream.\n\nIngredients.\n2 sugar\n\nMethod.\nGo sugar. Beat until gone.',
    { verbMatcher: (opening, closing) => opening === 'Go' && closing === 'gone' ? 'regular-match' : 'unknown' }).recipes[0];
  assert.equal(result.paths[0].pairs[0].evidence, 'regular-match');
});
