// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tm = require('vscode-textmate');
const onig = require('vscode-oniguruma');

async function main() {
  const wasm = fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm'));
  await onig.loadWASM(wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength));
  const filename = path.resolve(__dirname, '../syntaxes/chef.tmLanguage.json');
  const registry = new tm.Registry({
    onigLib: Promise.resolve({
      createOnigScanner: patterns => new onig.OnigScanner(patterns),
      createOnigString: text => new onig.OnigString(text)
    }),
    loadGrammar: async scope => scope === 'source.chef'
      ? tm.parseRawGrammar(fs.readFileSync(filename, 'utf8'), filename) : null
  });
  const grammar = await registry.loadGrammar('source.chef');
  assert.ok(grammar);
  const source = [
    'Honeyed Cream.', '', 'A modest preparation. Put is prose.', '',
    'Ingredients.', '100 ml cream', '25 g stirred sugar', 'heaped cups flour', 'eggs', '',
    'Cooking time: 15 minutes.', '', 'Pre-heat oven to 180 degrees Celsius (gas mark 4).', '',
    'Method.', 'Put cream into the mixing bowl. Add stirred sugar.',
    'Pour contents of the', '2nd mixing bowl into the baking dish.',
    'Whisk eggs. Beat eggs until whisked.', 'Serve with warm sauce.', '',
    'Serves 1.', '', 'Warm Sauce.', '', 'Method.', 'Refrigerate.'
  ];
  let stack = tm.INITIAL;
  const lines = source.map(line => {
    const result = grammar.tokenizeLine(line, stack);
    stack = result.ruleStack;
    return result.tokens.map(token => ({text: line.slice(token.startIndex, token.endIndex), scopes: token.scopes}));
  });
  function has(index, text, scope) {
    assert.ok(lines[index].some(t => t.text === text && t.scopes.includes(scope)),
      JSON.stringify({line: source[index], expected: {text, scope}, actual: lines[index]}));
  }
  has(0, 'Honeyed Cream', 'entity.name.function.recipe.chef');
  assert.ok(lines[2].every(t => t.scopes.includes('comment.block.prose.chef')));
  has(4, 'Ingredients', 'keyword.other.section.chef');
  has(5, '100', 'constant.numeric.chef');
  has(5, 'ml', 'storage.modifier.unit.liquid.chef');
  has(6, 'g', 'storage.modifier.unit.dry.chef');
  has(7, 'cups', 'storage.modifier.unit.ambiguous.chef');
  has(6, 'stirred sugar', 'variable.other.ingredient.chef');
  has(7, 'heaped', 'storage.modifier.measure.chef');
  has(8, 'eggs', 'variable.other.ingredient.chef');
  has(10, 'Cooking time:', 'keyword.other.metadata.chef');
  has(10, '15', 'constant.numeric.chef');
  has(10, 'minutes', 'storage.modifier.unit.time.chef');
  has(12, '180', 'constant.numeric.chef');
  has(12, 'degrees Celsius', 'storage.modifier.unit.temperature.chef');
  has(12, 'gas mark', 'storage.modifier.unit.temperature.chef');
  has(12, '4', 'constant.numeric.chef');
  has(15, 'Put', 'keyword.other.instruction.chef');
  has(15, 'Add', 'keyword.other.instruction.chef');
  has(16, 'Pour', 'keyword.other.instruction.chef');
  has(17, '2nd', 'constant.numeric.ordinal.chef');
  has(17, 'mixing bowl', 'support.type.utensil.chef');
  has(18, 'Whisk', 'keyword.control.loop.candidate.chef');
  has(18, 'until', 'keyword.control.loop.chef');
  has(18, 'whisked', 'keyword.control.loop.chef');
  has(19, 'Serve with', 'keyword.control.chef');
  has(21, 'Serves', 'keyword.other.serves.chef');
  has(21, '1', 'constant.numeric.chef');
  has(23, 'Warm Sauce', 'entity.name.function.recipe.chef');
  has(26, 'Refrigerate', 'keyword.control.chef');

  // Each independent fixture starts with a fresh TextMate state.
  function tokenize(text) {
    let state = tm.INITIAL;
    return text.split(/\r?\n/).map(line => {
      const result = grammar.tokenizeLine(line, state);
      state = result.ruleStack;
      return result.tokens.map(t => ({
        text: line.slice(t.startIndex, t.endIndex), scopes: t.scopes
      }));
    });
  }
  function expect(tokens, text, scope) {
    assert.ok(tokens.some(t => t.text === text && t.scopes.includes(scope)),
      JSON.stringify({expected: {text, scope}, actual: tokens}));
  }
  const instructionCases = [
    ['Take stock from refrigerator.', 'Take'],
    ['Put stock into mixing bowl.', 'Put'],
    ['Fold the stock into the 2nd mixing bowl.', 'Fold'],
    ['Add stock.', 'Add'],
    ['Add stock to mixing bowl.', 'Add'],
    ['Remove stock from mixing bowl.', 'Remove'],
    ['Combine stock into mixing bowl.', 'Combine'],
    ['Divide stock into mixing bowl.', 'Divide'],
    ['Add dry ingredients.', 'Add dry ingredients'],
    ['Liquefy stock.', 'Liquefy'],
    ['Liquify contents of the mixing bowl.', 'Liquify'],
    ['Stir for 2 minutes.', 'Stir'],
    ['Stir stock into the mixing bowl.', 'Stir'],
    ['Mix well.', 'Mix'],
    ['Mix the 3rd mixing bowl well.', 'Mix'],
    ['Clean mixing bowl.', 'Clean'],
    ['Pour contents of the mixing bowl into the 4th baking dish.', 'Pour']
  ];
  for (const [sentence, keyword] of instructionCases) {
    const tokens = tokenize('Stock.\n\nMethod.\n' + sentence)[3];
    expect(tokens, keyword, 'keyword.other.instruction.chef');
  }
  const controls = [
    ['Set aside.', 'Set aside'],
    ['Refrigerate.', 'Refrigerate'],
    ['Refrigerate for 2 hours.', 'Refrigerate'],
    ['Serve with warm stock.', 'Serve with']
  ];
  for (const [sentence, keyword] of controls) {
    expect(tokenize('Stock.\n\nMethod.\n' + sentence)[3], keyword, 'keyword.control.chef');
  }
  const measures = ['g', 'kg', 'pinch', 'pinches', 'ml', 'l', 'dash', 'dashes',
    'cup', 'cups', 'teaspoon', 'teaspoons', 'tablespoon', 'tablespoons'];
  for (const measure of measures) {
    const tokens = tokenize('Stock.\n\nIngredients.\n2 ' + measure + ' stock')[3];
    const kind = ['g', 'kg', 'pinch', 'pinches'].includes(measure) ? 'dry'
      : ['ml', 'l', 'dash', 'dashes'].includes(measure) ? 'liquid' : 'ambiguous';
    expect(tokens, '2', 'constant.numeric.chef');
    expect(tokens, measure, 'storage.modifier.unit.' + kind + '.chef');
    assert.ok(!tokens.some(t => t.text === measure && t.scopes.includes('constant.numeric.chef')));
    expect(tokens, 'stock', 'variable.other.ingredient.chef');
  }
  for (const declaration of ['stock', '2 stock', 'ml stock', '2 level cups stock']) {
    expect(tokenize('Stock.\n\nIngredients.\n' + declaration)[3], 'stock', 'variable.other.ingredient.chef');
  }
  for (const [sentence, unit] of [['Stir for 2 minutes.', 'minutes'], ['Refrigerate for 2 hours.', 'hours']]) {
    const tokens = tokenize('Stock.\n\nMethod.\n' + sentence)[3];
    expect(tokens, '2', 'constant.numeric.chef');
    expect(tokens, unit, 'storage.modifier.unit.time.chef');
  }
  const paragraph = 'Stock.\n\nMethod.\nPut stock into mixing bowl. Add stock.';
  assert.deepEqual(tokenize(paragraph), tokenize(paragraph.replace(/\n/g, '\r\n')));
  const ambiguous = tokenize('Stock.\n\nIngredients.\n2 g Add powder\n\nMethod.\nPut Add powder into mixing bowl.');
  expect(ambiguous[3], 'Add powder', 'variable.other.ingredient.chef');
  assert.ok(!ambiguous[6].some(t => t.text === 'Add' && t.scopes.includes('keyword.other.instruction.chef')));
  const incomplete = tokenize('Stock.\n\nMethod.\nPut stock into\n\nServes 1.');
  expect(incomplete[3], 'Put', 'keyword.other.instruction.chef');
  expect(incomplete[5], 'Serves', 'keyword.other.serves.chef');
  const loop = tokenize('Stock.\n\nMethod.\nBaste stock. Work until basted.');
  expect(loop[3], 'Baste', 'keyword.control.loop.candidate.chef');
  expect(loop[3], 'basted', 'keyword.control.loop.chef');

  const wrapped = tokenize('Stock.\n\nMethod.\nWhisk stock. Beat stock until\nwhisked. Put stock into\n2nd mixing bowl.');
  expect(wrapped[3], 'until', 'keyword.control.loop.chef');
  expect(wrapped[4], 'whisked', 'keyword.control.loop.chef');
  expect(wrapped[4], 'Put', 'keyword.other.instruction.chef');
  expect(wrapped[5], '2nd', 'constant.numeric.ordinal.chef');
  const names = tokenize('Stock.\n\nIngredients.\nServes powder\n\nMethod.\nPut mixing bowl powder into mixing bowl. Add until golden sugar.');
  expect(names[3], 'Serves powder', 'variable.other.ingredient.chef');
  assert.equal(names[6].filter(t => t.scopes.includes('support.type.utensil.chef')).length, 1);
  assert.ok(!names[6].some(t => t.scopes.includes('keyword.control.loop.chef')));
  const noServes = tokenize('Stock.\n\nMethod.\nRefrigerate.\n\nWarm Stock.\n\nMethod.\nRefrigerate.');
  expect(noServes[5], 'Warm Stock', 'entity.name.function.recipe.chef');
  const ref = tokenize('Stock.\n\nMethod.\nServe with warm\nstock. Clean mixing bowl.');
  assert.ok(ref[4].some(t => t.text.trim() === 'stock' && t.scopes.includes('entity.name.function.reference.chef')));
  expect(ref[4], 'Clean', 'keyword.other.instruction.chef');
  console.log('Expanded instruction, measurement and recovery checks passed');
  console.log('Chef TextMate tokenization checks passed');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
