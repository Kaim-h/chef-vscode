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

const { analyzeDocument } = require('../src/semantic/model.ts');
const { loopIssues } = require('../src/semantic/loop-diagnostics.ts');
function warnings(body, options) {
  const source = 'Cream.\n\nIngredients.\n3 eggs\n2 sugar\n1 cream\n\nMethod.\n'+body;
  return loopIssues(analyzeDocument(source,options)).map(i=>[i.code,source.slice(i.range.start,i.range.end)]);
}
test('unanimous loop defects use boundary-specific ranges', () => {
  assert.deepEqual(warnings('Set aside. Whisk eggs.'),[
    ['outside-loop-exit','Set aside.'],['unmatched-loop-opening','Whisk']]);
  assert.deepEqual(warnings('Beat until whisked.'),[['unmatched-loop-closing','whisked']]);
});
test('nested balanced and custom loops do not warn', () => {
  assert.deepEqual(warnings('Freeze eggs. Grind sugar. Set aside. Beat cream until ground. Beat until frozen.'),[]);
  assert.deepEqual(warnings('Glorp eggs. Beat until glorpt.'),[]);
  assert.deepEqual(warnings('Add sugar.'),[]);
  assert.deepEqual(warnings('Add sugar. Beat until added.'),[]);
});
test('unavailable or unresolved context does not cause cascading loop warnings', () => {
  assert.deepEqual(warnings('Whisk eggs. Beat until'),[]);
  assert.deepEqual(warnings('Whisk missing. Set aside.'),[]);
  assert.deepEqual(warnings('Add sugar. Add sugar. Set aside.',{maxPaths:1}),[]);
  assert.deepEqual(warnings('Whisk eggs. Refridgerate.'),[]);
});
test('ambiguous recovery does not blame a boundary that can be matched', () => {
  assert.deepEqual(warnings('Set aside. Add sugar.'),[['outside-loop-exit','Set aside.']]);
});
test('loop defects do not cross recipe boundaries', () => {
  assert.deepEqual(warnings('Whisk eggs.\n\nSauce.\n\nMethod.\nBeat until whisked.'),[
    ['unmatched-loop-opening','Whisk'],['unmatched-loop-closing','whisked']]);
});

const { loopBoundaries, closingSuggestions } = require('../src/semantic/loop-features.ts');
const featurePrefix = 'Cream.\n\nIngredients.\n3 eggs\n2 sugar\n1 cream\n\nMethod.\n';
test('nested boundary evidence preserves source spans and distinct decrement', () => {
  const source = featurePrefix+'Freeze eggs. Grind sugar. Beat cream until ground. Beat until frozen.';
  assert.deepEqual(loopBoundaries(analyzeDocument(source)).map(p=>[
    source.slice(p.opening.start,p.opening.end),source.slice(p.closing.start,p.closing.end),p.evidence
  ]),[['Freeze','frozen','dictionary-match'],['Grind','ground','dictionary-match']]);
});
test('loop roles suppressed when recovery, truncation or unresolved operands prevent confidence', () => {
  for (const method of ['Whisk eggs.', 'Whisk eggs. Beat until', 'Whisk missing. Beat until whisked.'])
    assert.deepEqual(loopBoundaries(analyzeDocument(featurePrefix+method)),[]);
  assert.deepEqual(loopBoundaries(analyzeDocument(featurePrefix+'Add sugar. Beat until added.',{maxPaths:1})),[]);
});
test('prefix completion uses innermost unanimous opening, including unfinished closing', () => {
  const body='Freeze eggs. Grind sugar. Beat cream until ';
  const source=featurePrefix+body;
  const recipe=analyzeDocument(source).recipes[0];
  assert.deepEqual(closingSuggestions(recipe,source.indexOf('Beat cream')).map(s=>s.form),['ground']);
  const completed=featurePrefix+'Freeze eggs. Grind sugar. Beat cream until ground. Beat until ';
  assert.deepEqual(closingSuggestions(analyzeDocument(completed).recipes[0],completed.lastIndexOf('Beat until')).map(s=>s.form),['frozen']);
});
test('ambiguous, unresolved and already closed prefixes do not suggest a loop participle', () => {
  for (const body of ['Add sugar.','Whisk missing.','Freeze eggs. Beat until frozen.','Set aside. Freeze eggs.']) {
    const source=featurePrefix+body+' Beat until ';
    assert.deepEqual(closingSuggestions(analyzeDocument(source).recipes[0],source.lastIndexOf('Beat until')),[]);
  }
});
