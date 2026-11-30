// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseDocument } = require('../src/parser/document.ts');
const { resolveDocument } = require('../src/semantic/references.ts');
const { assessDocument } = require('../src/semantic/selection.ts');

function selections(ingredients, method) {
  const source = 'Cream.\n\nIngredients.\n' + ingredients + '\n\nMethod.\n' + method;
  return assessDocument(resolveDocument(parseDocument(source))).recipes[0].instructions;
}
const operations = result => result.preferred.map(c => c.interpretation.operation);

test('declaration evidence narrows explicit arithmetic destination', () => {
  const [result] = selections('2 sugar', 'Add sugar to the 2nd mixing bowl.');
  assert.equal(result.status, 'unique');
  assert.deepEqual(operations(result), ['add']);
  assert.equal(result.preferred[0].interpretation.bowl.ordinal.text, '2nd');
  assert.equal(result.assessments.length, 3);
  assert.equal(result.references.candidates.length, 3);
});
test('built-in and loop interpretations sharing an operand remain ambiguous', () => {
  const [add, liquefy] = selections('2 sugar\n3 butter', 'Add the sugar. Liquefy the butter.');
  assert.equal(add.status, 'ambiguous');
  assert.equal(liquefy.status, 'ambiguous');
  assert.deepEqual(operations(add), ['add', 'loopStart']);
  assert.deepEqual(operations(liquefy), ['liquefy', 'loopStart']);
});
test('unusual declaration can support an implicit destination and a loop', () => {
  const [result] = selections('2 sugar to the 2nd mixing bowl', 'Add sugar to the 2nd mixing bowl.');
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual(operations(result), ['add', 'loopStart']);
  assert.equal(result.preferred[0].interpretation.bowl.ordinal, null);
});
test('undefined value is not missing reference evidence', () => {
  const [result] = selections('sugar', 'Take sugar from refrigerator.');
  assert.equal(result.status, 'unique');
  assert.equal(result.preferred[0].ingredient.matches[0].symbol.effective.initialValue, null);
});
test('ambiguous operand remains ambiguous even with one preferred operation', () => {
  const [result] = selections('2 sugar\n3 the sugar', 'Put the sugar into mixing bowl.');
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual(operations(result), ['put']);
});
test('missing targets are retained when no alternative is supported', () => {
  const [result] = selections('2 sugar', 'Add eggs.');
  assert.equal(result.status, 'unresolved');
  assert.deepEqual(operations(result), ['add', 'loopStart']);
  assert.ok(result.assessments.every(a => a.evidence === 'missing-reference'));
});
test('operand-free built-in is supported but not declared valid', () => {
  const [result] = selections('2 sugar', 'Set aside.');
  assert.equal(result.status, 'unique');
  assert.deepEqual(operations(result), ['setAside']);
});
test('missing and duplicate auxiliary targets retain distinct status', () => {
  const source = 'Cream.\n\nMethod.\nServe with Missing. Serve with Sauce.\n\nSauce.\n\nMethod.\nRefrigerate.\n\nsauce.\n\nMethod.\nRefrigerate.';
  const [missing, duplicate] = assessDocument(resolveDocument(parseDocument(source))).recipes[0].instructions;
  assert.equal(missing.status, 'unresolved');
  assert.equal(duplicate.status, 'ambiguous');
  assert.deepEqual(operations(duplicate), ['serveWith']);
});
test('unknown and incomplete sentences remain distinguishable', () => {
  const [unknown, incomplete] = selections('2 sugar', '?. Put sugar into');
  assert.equal(unknown.status, 'unrecognized');
  assert.equal(incomplete.status, 'incomplete');
});
