// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {analyzeDocument} = require('../src/semantic/model.ts');
const {semanticIssues} = require('../src/semantic/diagnostics.ts');
const prefix = 'Cream.\n\nIngredients.\n2 sugar\n3 brown sugar\n4 the sugar\n\nMethod.\n';
function check(body, expected, options) {
  const source = prefix + body;
  assert.deepEqual(semanticIssues(analyzeDocument(source, options)).map(i =>
    [i.code, source.slice(i.range.start, i.range.end)]), expected);
}
test('terminated unrecognized instruction, not incomplete typing', () => {
  check('Refridgerate. Refridgerate', [['unrecognized-instruction','Refridgerate.']]);
});
test('missing references use exact shared ranges or conservative sentence fallback', () => {
  check('Add honey. Put butter into mixing bowl. Serve with Sauce.', [
    ['missing-ingredient','honey'],
    ['unresolved-reference','Put butter into mixing bowl.'],
    ['unresolved-reference','Serve with Sauce.']
  ]);
  check('Add the honey.', [['unresolved-reference','Add the honey.']]);
});
test('supported alternatives suppress warnings, including operand-free instructions', () => {
  check('Add the sugar. Put brown\n sugar into mixing bowl. Mix well. Add dry ingredients. Refrigerate.', []);
  check('Whisk sugar. Beat sugar until whisked.', []);
  check('Serve with sauce.\n\nSauce.\n\nMethod.\nRefrigerate.', []);
  check('Serve with sauce.\n\nSauce.\n\nMethod.\nRefrigerate.\n\nSauce.\n\nMethod.\nRefrigerate.', []);
});
test('merged sentences warn without treating newlines as terminators', () => {
  check('Put sugar into mixing bowl\nAdd sugar.\n\nServes 1.', [
    ['unresolved-reference','Put sugar into mixing bowl\nAdd sugar.']
  ]);
  check('Put sugar into mixing bowl\nServes 1.', [
    ['unresolved-reference','Put sugar into mixing bowl\nServes 1.']
  ]);
  check('Put sugar into\n mixing bowl. Add sugar.', []);
});
test('loop search limits do not turn supported local candidates into errors', () => {
  check('Add sugar. Add sugar. Refrigerate.', [], {maxPaths:1});
});
test('ingredients are scoped to each recipe and missing values are not missing declarations', () => {
  check('Serve with sauce.\n\nSauce.\n\nIngredients.\nbutter\n\nMethod.\nAdd butter. Add sugar.', [
    ['missing-ingredient','sugar']
  ]);
});
