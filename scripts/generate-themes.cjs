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
// Shared syntax roles; more-specific Chef selectors remain unchanged.
const generalRules = [
  ["comment",["comment"],"italic"],
  ["ingredient",["string","markup.inline.raw"]],
  ["number",["constant.numeric","constant.language","constant.character","constant.other.color"]],
  ["section",["keyword","storage"]],
  ["flow",["keyword.control"]],
  ["instruction",["keyword.operator"]],
  ["recipe",["entity.name.function","support.function"]],
  ["utensil",["entity.name.type","entity.name.class","support.type","support.class","entity.name.namespace"]],
  ["ingredient",["variable","variable.other"]],
  ["liquid",["variable.parameter","variable.language"]],
  ["ambiguous",["variable.other.property","support.variable","support.constant","meta.object-literal.key","support.type.property-name"]],
  ["section",["entity.name.tag","markup.heading"],"bold"],
  ["liquid",["entity.other.attribute-name","markup.underline.link"]],
  ["recipe",["markup.bold"],"bold"],
  ["ambiguous",["markup.italic"],"italic"],
  ["foreground",["punctuation"]],
  ["flow",["invalid","markup.deleted"]],
  ["ingredient",["markup.inserted"]],
  ["number",["markup.changed"]]
];
const generalSemantic = {
  "namespace": "utensil",
  "type": "utensil",
  "class": "utensil",
  "enum": "utensil",
  "interface": "utensil",
  "struct": "utensil",
  "typeParameter": "utensil",
  "parameter": "liquid",
  "variable": "ingredient",
  "property": "ambiguous",
  "enumMember": "number",
  "event": "recipe",
  "function": "recipe",
  "method": "recipe",
  "macro": "instruction",
  "keyword": "section",
  "modifier": "section",
  "comment": "comment",
  "string": "ingredient",
  "number": "number",
  "regexp": "liquid",
  "operator": "instruction",
  "decorator": "recipe",
  "variable.readonly": "number",
  "property.readonly": "number"
};
function theme(p) {
  return {
    name: 'Chef ' + p.name,
    type: p.type || 'dark',
    colors: {'editor.background': p.background, 'editor.foreground': p.foreground, ...editorColors[p.id]},
    tokenColors: [...generalRules, ...rules].map(([key, scope, fontStyle]) => ({scope, settings: {foreground:p[key], fontStyle:fontStyle || ''}})),
    semanticHighlighting: true,
    semanticTokenColors: {...Object.fromEntries(Object.entries(generalSemantic).map(([type, role]) => [type, {foreground:p[role]}])), 'chefIngredient:chef': {foreground:p.ingredient, bold:false, italic:false}}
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
