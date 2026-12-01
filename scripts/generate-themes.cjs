// SPDX-License-Identifier: GPL-3.0-only
// Deterministic theme generation. Run node scripts/generate-themes.cjs --check in CI.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { palettes, default: recommended } = require('../themes/palettes.json');
const editorColors = require('../themes/editor-colors.json');
const rules = [
  ['recipe', ['entity.name.function.recipe.chef'], 'bold'],
  ['recipe', ['entity.name.function.reference.chef']],
  ['section', ['keyword.other.section.chef', 'keyword.other.metadata.chef', 'keyword.other.serves.chef'], 'bold'],
  ['instruction', ['keyword.other.instruction.chef']],
  ['flow', ['keyword.control.chef', 'keyword.control.loop.chef', 'keyword.control.loop.candidate.chef'], 'bold'],
  ['ingredient', ['variable.other.ingredient.chef']],
  ['number', ['constant.numeric.chef', 'constant.numeric.ordinal.chef']],
  ['dry', ['storage.modifier.unit.dry.chef']],
  ['liquid', ['storage.modifier.unit.liquid.chef']],
  ['ambiguous', ['storage.modifier.unit.ambiguous.chef']],
  ['ambiguous', ['storage.modifier.measure.chef'], 'italic'],
  ['utensil', ['support.type.utensil.chef', 'storage.modifier.unit.time.chef', 'storage.modifier.unit.temperature.chef']],
  ['comment', ['comment.block.prose.chef'], 'italic'],
  ['foreground', ['punctuation.terminator.chef']]
];
function theme(p) {
  return {
    name: 'Chef ' + p.name,
    type: p.type || 'dark',
    colors: {'editor.background': p.background, 'editor.foreground': p.foreground, ...editorColors[p.id]},
    tokenColors: rules.map(([key, scope, fontStyle]) => ({scope, settings: {foreground:p[key], fontStyle:fontStyle || ''}})),
    semanticHighlighting: true,
    semanticTokenColors: {'chefIngredient:chef': {foreground:p.ingredient, bold:false, italic:false}}
  };
}
function contributions() {
  return [...palettes].sort((a,b)=>Number(b.id===recommended)-Number(a.id===recommended)).map(p=>({
    label: 'Chef '+p.name, uiTheme:p.type === 'light' ? 'vs' : 'vs-dark', path:'./themes/'+p.id+'.json'
  }));
}
if (require.main === module) {
  const check = process.argv.includes('--check');
  for (const p of palettes) {
    const target = path.join(root,'themes',p.id+'.json');
    const content = JSON.stringify(theme(p),null,2)+'\n';
    if (check) {
      if (fs.readFileSync(target,'utf8') !== content) throw new Error('Stale theme: '+p.id);
    } else fs.writeFileSync(target,content);
  }
}
module.exports = {theme, contributions};
