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
  has(5, 'ml', 'keyword.other.unit.chef');
  has(6, 'stirred sugar', 'variable.other.ingredient.chef');
  has(7, 'heaped', 'storage.modifier.measure.chef');
  has(8, 'eggs', 'variable.other.ingredient.chef');
  has(10, 'Cooking time:', 'keyword.other.metadata.chef');
  has(12, '180', 'constant.numeric.chef');
  has(15, 'Put', 'keyword.operator.instruction.chef');
  has(15, 'Add', 'keyword.operator.instruction.chef');
  has(16, 'Pour', 'keyword.operator.instruction.chef');
  has(17, '2nd', 'constant.numeric.ordinal.chef');
  has(17, 'mixing bowl', 'support.type.utensil.chef');
  has(18, 'Whisk', 'keyword.control.loop.candidate.chef');
  has(18, 'until', 'keyword.control.loop.chef');
  has(18, 'whisked', 'keyword.control.loop.chef');
  has(19, 'Serve with', 'keyword.control.chef');
  has(21, 'Serves', 'keyword.control.chef');
  has(23, 'Warm Sauce', 'entity.name.function.recipe.chef');
  has(26, 'Refrigerate', 'keyword.control.chef');
  console.log('Chef TextMate tokenization checks passed');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
