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
test('missing references use exact shared or explicit built-in operand ranges', () => {
  check('Add honey. Put butter into mixing bowl. Serve with Sauce.', [
    ['missing-ingredient','honey'],
    ['missing-ingredient','butter'],
    ['missing-recipe','Sauce']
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
    ['possible-missing-period','l']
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

test('instruction-shaped ingredient names are not presumed to be punctuation errors', () => {
  const source = 'Cream.\n\nIngredients.\n2 sugar into mixing bowl Add sugar\n\nMethod.\nPut sugar into mixing bowl\nAdd sugar.';
  assert.deepEqual(semanticIssues(analyzeDocument(source)), []);
});
test('CRLF, non-BMP characters and repeated references preserve exact offsets', () => {
  const source = 'Cream.\r\n\r\nIngredients.\r\n2 sugar\r\n\r\nMethod.\r\nAdd 🍯 honey. Add 🍯 honey.';
  const issues = semanticIssues(analyzeDocument(source));
  const first = source.indexOf('🍯 honey');
  const second = source.lastIndexOf('🍯 honey');
  assert.deepEqual(issues, [first, second].map(start => ({
    code:'missing-ingredient', range:{start, end:start+'🍯 honey'.length}
  })));
});
test('a missing arbitrary loop condition remains a general warning', () => {
  check('Whisk honey.', [['unresolved-reference','Whisk honey.']]);
});
test('an operand-free loop closing can remain plausible without proving balance', () => {
  check('Beat until whisked.', []);
});
test('reference resolution does not assert initialization or duplicate declaration errors', () => {
  const source = 'Cream.\n\nIngredients.\n2 sugar\nsugar\n\nMethod.\nAdd sugar.';
  assert.deepEqual(semanticIssues(analyzeDocument(source)), []);
});

test('explicit built-in hints never override a supported generic loop', () => {
  const source = 'Cream.\n\nIngredients.\n2 butter into mixing bowl\n3 with Sauce\n\nMethod.\nPut butter into mixing bowl. Serve with Sauce.';
  assert.deepEqual(semanticIssues(analyzeDocument(source)), []);
});
test('explicit built-in operand with article ambiguity stays conservative', () => {
  check('Put the butter into mixing bowl.', [['unresolved-reference','Put the butter into mixing bowl.']]);
});

test('same-line and CRLF recovery point immediately before the separating whitespace', () => {
  for (const separator of [' ', '\r\n', '\n  ', '\t']) {
    const body = 'Put sugar into mixing bowl'+separator+'Add sugar.';
    const source = prefix+body;
    const [issue] = semanticIssues(analyzeDocument(source));
    assert.equal(issue.code,'possible-missing-period');
    assert.equal(issue.insertion,source.indexOf(separator+'Add sugar.'));
    assert.equal(source.slice(issue.range.start,issue.range.end),'l');
    const repaired = source.slice(0,issue.insertion)+'.'+source.slice(issue.insertion);
    assert.deepEqual(semanticIssues(analyzeDocument(repaired)),[]);
  }
});
test('recovery does not assume an undefined operand or split arbitrary loop prose', () => {
  check('Put sugar into mixing bowl Add honey.',[['unresolved-reference','Put sugar into mixing bowl Add honey.']]);
  check('Whisk sugar Add sugar.',[['unresolved-reference','Whisk sugar Add sugar.']]);
});
test('recovery search is bounded and ambiguous insertion points are suppressed', () => {
  const {recoverPeriod}=require('../src/semantic/recovery.ts');
  const source='Cream.\n\nIngredients.\n2 sugar\n3 sugar Add sugar\n4 sugar Add sugar Add sugar\n\nMethod.\nAdd sugar Add sugar Add sugar Add sugar.';
  const model=analyzeDocument(source), recipe=model.recipes[0];
  assert.equal(recoverPeriod(recipe.selection.instructions[0].references.instruction.sentence,
    model.selection.references.symbols,recipe.selection.references.scope),undefined);
  const long='Put sugar into mixing bowl '+('X '.repeat(33))+'Add sugar.';
  const m=analyzeDocument(prefix+long),r=m.recipes[0];
  assert.equal(recoverPeriod(r.selection.instructions[0].references.instruction.sentence,
    m.selection.references.symbols,r.selection.references.scope),undefined);
});

test('dictionary hints flag likely regularization without rejecting arbitrary morphology', () => {
  const {morphologyIssues}=require('../src/semantic/morphology-diagnostics.ts');
  for (const [opening,closing,forms] of [
    ['Freeze','freezed',['frozen']],['Overeat','overeated',['overeaten']],
    ['Freeze','frozen',[]],['Glorp','glorped',[]],['Freeze','frozzen',[]],
    ['Hurt','hurt',[]],['Burn','burnt',[]]
  ]) {
    const source=prefix+opening+' sugar. Beat until '+closing+'.';
    const issues=morphologyIssues(analyzeDocument(source),source);
    assert.deepEqual(issues.flatMap(i=>i.forms),forms,opening+' / '+closing);
    if(forms.length) assert.equal(source.slice(issues[0].range.start,issues[0].range.end),closing);
  }
  const broken=prefix+'Freeze sugar. Beat until freezed';
  assert.deepEqual(morphologyIssues(analyzeDocument(broken),broken),[]);
  const ambiguous=prefix+'Add sugar. Freeze sugar. Beat until freezed.';
  assert.deepEqual(morphologyIssues(analyzeDocument(ambiguous,{maxPaths:1}),ambiguous),[]);
});

test('quick fixes preserve whitespace and repair only the supported diagnostic span', () => {
  const {suggestedFixes}=require('../src/semantic/fixes.ts');
  for (const [source,code,expected] of [
    ['Cream  \n\nMethod.\nRefrigerate.','incomplete-title','Cream.  \n\nMethod.\nRefrigerate.'],
    ['Cream.\n\nMethod  \nRefrigerate.','incomplete-header','Cream.\n\nMethod.  \nRefrigerate.'],
    [prefix+'Put sugar into mixing bowl','incomplete-sentence',prefix+'Put sugar into mixing bowl.'],
    [prefix+'Put sugar into mixing bowl\r\nAdd sugar.','possible-missing-period',prefix+'Put sugar into mixing bowl.\r\nAdd sugar.'],
    [prefix+'Freeze sugar. Beat until FREEZED.','possible-participle-mismatch',prefix+'Freeze sugar. Beat until FROZEN.']
  ]) {
    const fixes=suggestedFixes(analyzeDocument(source),source).filter(f=>f.code===code);
    assert.equal(fixes.length,1,code);
    const f=fixes[0];
    const repaired=source.slice(0,f.range.start)+f.replacement+source.slice(f.range.end);
    assert.equal(repaired,expected);
    assert.ok(!suggestedFixes(analyzeDocument(repaired),repaired).some(x=>x.code===code));
  }
});
test('quick fixes do not invent declarations or rewrite unknown custom forms', () => {
  const {suggestedFixes}=require('../src/semantic/fixes.ts');
  for (const body of ['Add honey.','Serve with Sauce.','Glorp sugar. Beat until glorpt.',
    'Put sugar into mixing bowl\nServes 1.','Refridgerate.']) {
    const source=prefix+body;
    assert.deepEqual(suggestedFixes(analyzeDocument(source),source),[]);
  }
});

test('runtime prefix analysis tracks initialization and independent bowl depth', () => {
  const {runtimeIssues}=require('../src/semantic/runtime-diagnostics.ts');
  const pre='Cream.\n\nIngredients.\nsugar\n2 butter\n\nMethod.\n';
  for(const [body,codes] of [
    ['Put sugar into mixing bowl.',['possible-uninitialized-ingredient']],
    ['Take sugar from refrigerator. Put sugar into mixing bowl.',[]],
    ['Put butter into mixing bowl. Fold sugar into mixing bowl. Put sugar into mixing bowl.',[]],
    ['Fold sugar into mixing bowl.',['possible-bowl-underflow']],
    ['Add butter.',['possible-bowl-underflow']],
    ['Put butter into mixing bowl. Clean mixing bowl. Remove butter.',['possible-bowl-underflow']],
    ['Put butter into 1st mixing bowl. Fold sugar into 2nd mixing bowl.',['possible-bowl-underflow']],
    ['Put butter into 1st mixing bowl. Fold sugar into mixing bowl.',[]],
    ['Refrigerate. Put sugar into mixing bowl.',[]]
  ]) assert.deepEqual(runtimeIssues(analyzeDocument(pre+body)).map(i=>i.code),codes,body);
});
test('runtime loop hints require known nonzero condition, unchanged value and no possible exit', () => {
  const {runtimeIssues}=require('../src/semantic/runtime-diagnostics.ts');
  const pre='Cream.\n\nIngredients.\n2 sugar\n3 butter\n0 salt\n\nMethod.\n';
  for(const [body,codes] of [
    ['Freeze sugar. Beat until frozen.',['possible-nontermination']],
    ['Freeze sugar. Beat butter until frozen.',['possible-nontermination']],
    ['Freeze sugar. Beat sugar until frozen.',[]],
    ['Freeze sugar. Set aside. Beat until frozen.',[]],
    ['Freeze sugar. Take sugar from refrigerator. Beat until frozen.',[]],
    ['Freeze salt. Beat until frozen.',[]],
    ['Glorp sugar. Beat until glorpt.',[]],
    ['Take sugar from refrigerator. Freeze sugar. Beat until frozen.',[]],
    ['Freeze sugar. Refrigerate. Beat until frozen.',[]]
  ]) assert.deepEqual(runtimeIssues(analyzeDocument(pre+body)).map(i=>i.code),codes,body);
});
test('runtime analysis suppresses unknown auxiliary bowl depth and broken structure', () => {
  const {runtimeIssues}=require('../src/semantic/runtime-diagnostics.ts');
  const source='Cream.\n\nMethod.\nServe with Sauce.\n\nSauce.\n\nIngredients.\n2 sugar\n\nMethod.\nAdd sugar.';
  assert.deepEqual(runtimeIssues(analyzeDocument(source)),[]);
  assert.deepEqual(runtimeIssues(analyzeDocument(source.replace('Add sugar.','Clean mixing bowl. Add sugar.'))).map(i=>i.code),['possible-bowl-underflow']);
  assert.deepEqual(runtimeIssues(analyzeDocument(prefix+'Add sugar. Freeze sugar.')),[]);
  assert.deepEqual(runtimeIssues(analyzeDocument(prefix+'Add sugar.',{maxPaths:1})),[]);
});
