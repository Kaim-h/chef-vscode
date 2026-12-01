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

test('broad AGID data supplies additional irregular and regular verb forms', () => {
  for (const [base,form] of [['Overeat','overeaten'],['Rewrite','rewritten'],
    ['Misunderstand','misunderstood'],['Proofread','proofread'],['Admit','admitted'],
    ['Format','formatted'],['Enrol','enrolled']]) {
    assert.equal(verbEvidence(base,form),'dictionary-match');
  }
  assert.equal(verbEvidence('Overeat','overate'),'unknown');
  assert.equal(verbEvidence('Rewrite','rewrote'),'unknown');
  assert.equal(verbEvidence('Format','formated'),'unknown');
  assert.equal(verbEvidence('Glorp','glorped'),'regular-match');
});
test('AGID extraction rejects uncertain POS, flagged forms and obscure variants', () => {
  const {extract} = require('../scripts/generate-agid.cjs');
  const result = extract([
    'freeze V: froze | frozen | freezing | freezes',
    'glorp V?: glorped | glorping | glorps',
    'mix V: mixed, mixt 2, mixxed?, mixed< 1 | mixing | mixes',
    'travel V: traveled, travelled 1 | traveling | travels',
    'be V: was | were | been | being | am | are | is | are',
    'wit V: wist | witting | wot | wit | wit',
    'may V: might | may'
  ].join('\n'));
  assert.deepEqual(result,{be:['been'],freeze:['frozen'],mix:['mixed'],travel:['traveled','travelled'],wit:['wist']});
});
test('vendored AGID dataset and original notice remain intact', () => {
  const {agidParticiples}=require('../src/semantic/agid-participles.ts');
  const {createHash}=require('node:crypto');
  const fs=require('node:fs'),path=require('node:path');
  assert.equal(Object.keys(agidParticiples).length,8704);
  assert.equal(Object.values(agidParticiples).reduce((n,forms)=>n+forms.length,0),9026);
  const readme=fs.readFileSync(path.join(__dirname,'../data/agid/README'));
  assert.equal(createHash('sha256').update(readme).digest('hex'),'d7e5fee4bd2d370c231581679e9d4f4a099cef0629f44aa64e0b0b46ed8a8167');
  const {render}=require('../scripts/generate-agid.cjs');
  assert.equal(fs.readFileSync(path.join(__dirname,'../src/semantic/agid-participles.ts'),'utf8'),render(agidParticiples));
});
