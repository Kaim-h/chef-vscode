// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseDocument } = require('../src/parser/document.ts');
const { resolveDocument } = require('../src/semantic/references.ts');
const { assessDocument } = require('../src/semantic/selection.ts');
const { analyzeLoops, balancedPaths, regularVerbEvidence } = require('../src/semantic/loops.ts');
function recipe(method) {
  return assessDocument(resolveDocument(parseDocument(
    'Cream.\n\nIngredients.\n3 eggs\n2 sugar\n1 cream\n\nMethod.\n' + method
  ))).recipes[0];
}
test('nested loops bind condition, independent decrement and innermost exit', () => {
  const paths = balancedPaths(analyzeLoops(recipe(
    'Whisk the eggs. Stir the sugar. Set aside. Beat cream until stirred. Beat until whisked.'
  ), regularVerbEvidence));
  assert.equal(paths.length, 1);
  const p = paths[0];
  assert.deepEqual(p.pairs.map(x => [x.opening, x.closing]), [[1,3],[0,4]]);
  assert.equal(p.pairs[0].condition.ingredient.matches[0].symbol.name, 'sugar');
  assert.equal(p.pairs[0].decrement.ingredient.matches[0].symbol.name, 'cream');
  assert.equal(p.pairs[1].decrement.ingredient, null);
  assert.deepEqual(p.exits, [{instruction:2, opening:1}]);
  assert.ok(p.pairs.every(pair => pair.evidence === 'regular-match'));
});
test('arithmetic is preferred structurally when no loop ending exists', () => {
  const paths = balancedPaths(analyzeLoops(recipe('Add sugar.')));
  assert.equal(paths.length, 1);
  assert.equal(paths[0].choices[0].interpretation.operation, 'add');
});
test('built-in verb can open a balanced loop', () => {
  const paths = balancedPaths(analyzeLoops(recipe('Add sugar. Beat sugar until added.')));
  assert.equal(paths.length, 1);
  assert.equal(paths[0].choices[0].interpretation.operation, 'loopStart');
});
test('unknown morphology remains available and does not reject a loop', () => {
  const paths = balancedPaths(analyzeLoops(recipe('Go the eggs. Beat until gone.'), regularVerbEvidence));
  assert.equal(paths.length, 1);
  assert.equal(paths[0].pairs[0].evidence, 'unknown');
  assert.equal(regularVerbEvidence('Bake','baked'), 'regular-match');
  assert.equal(regularVerbEvidence('Fry','fried'), 'regular-match');
});
test('unmatched structures and outside exits remain recovery evidence', () => {
  const p = balancedPaths(analyzeLoops(recipe('Set aside. Whisk eggs.')))[0];
  assert.deepEqual(p.exits, [{instruction:0, opening:null}]);
  assert.deepEqual(p.unmatchedOpenings, [1]);
});
test('bounded search never claims exhaustive results', () => {
  const result = analyzeLoops(recipe('Add sugar. Add sugar. Add sugar.'), regularVerbEvidence, 2);
  assert.equal(result.truncated, true);
  assert.ok(result.paths.length <= 2);
  assert.deepEqual(balancedPaths(result), []);
});
test('unfinished input does not establish exhaustive loop relationships', () => {
  const result = analyzeLoops(recipe('Whisk eggs. Beat until'));
  assert.equal(result.truncated, true);
  assert.deepEqual(balancedPaths(result), []);
});
