// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {participleSuggestions, verbEvidence} = require('../src/semantic/morphology.ts');
const {analyzeDocument} = require('../src/semantic/model.ts');

test('dictionary handles irregulars, invariant forms and regional variants', () => {
  for (const [base, form] of [['Freeze','frozen'], ['Grind','ground'], ['Beat','beaten'],
    ['Cut','cut'], ['Go','gone'], ['Burn','burnt'], ['Burn','burned'],
    ['Travel','travelled'], ['Travel','traveled'], ['Sauté','saute\u0301ed']]) {
    assert.equal(verbEvidence(base,form),'dictionary-match');
  }
});
test('dictionary entries do not invent regular alternatives', () => {
  assert.equal(verbEvidence('Freeze','freezed'),'unknown');
  assert.equal(verbEvidence('Visit','visitted'),'unknown');
  assert.equal(verbEvidence('Stir','stired'),'unknown');
});
test('unknown and invented verbs retain provisional regular forms', () => {
  assert.equal(verbEvidence('Glorp','glorped'),'regular-match');
  assert.equal(verbEvidence('Glorp','glorpt'),'unknown');
  assert.equal(verbEvidence('Écraser','écrasé'),'unknown');
  assert.deepEqual(participleSuggestions(''),[]);
  assert.ok(participleSuggestions('constructor').every(s=>s.evidence==='regular-match'));
  assert.deepEqual(participleSuggestions('Freeze').map(s=>s.form),['frozen']);
});
test('default semantic model uses dictionary evidence without rejecting custom morphology', () => {
  const prefix = 'Cream.\n\nIngredients.\n2 sugar\n\nMethod.\n';
  for (const [open,close,evidence] of [['Freeze','frozen','dictionary-match'],['Glorp','glorpt','unknown']]) {
    const model = analyzeDocument(prefix+open+' sugar. Beat until '+close+'.');
    assert.equal(model.recipes[0].paths.length,1);
    assert.equal(model.recipes[0].paths[0].pairs[0].evidence,evidence);
  }
});
