// SPDX-License-Identifier: GPL-3.0-only
// Deterministic theme generation. Run node scripts/generate-themes.cjs --check in CI.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { palettes, default: recommended } = require('../themes/palettes.json');
const editorColors = require('../themes/editor-colors.json');
const general = require('./theme-general.cjs');
const chef = require('./theme-chef.cjs');
function theme(p) {
  return {
    name: 'Chef ' + p.name,
    type: p.type || 'dark',
    colors: {'editor.background': p.background, 'editor.foreground': p.foreground, ...editorColors[p.id]},
    tokenColors: [...general.rules.map(([role, scope, fontStyle]) => ({scope, settings:{foreground:p[general.roles[role]],fontStyle:fontStyle || ''}})), ...chef.rules.map(([key, scope, fontStyle]) => ({scope, settings:{foreground:p[key],fontStyle:fontStyle || ''}}))],
    semanticHighlighting: true,
    semanticTokenColors: {...Object.fromEntries(Object.entries(general.semantic).map(([type, role]) => [type, {foreground:p[general.roles[role]]}])), ...chef.semantic(p)}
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
