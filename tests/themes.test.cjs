// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {theme,contributions}=require('../scripts/generate-themes.cjs');
const data=require('../themes/palettes.json');
const manifest=require('../package.json');
test('five optional themes, Sorbet recommended first, no automatic theme setting',()=>{
  assert.equal(data.default,'sorbet');
  assert.equal(data.palettes.length,5);
  assert.deepEqual(manifest.contributes.themes,contributions());
  assert.equal(contributions()[0].label,'Chef Sorbet');
  assert.equal(manifest.contributes.configurationDefaults?.['workbench.colorTheme'],undefined);
});
test('generated themes match palette data and shared rules',()=>{
  for(const p of data.palettes){
    assert.equal(fs.readFileSync(path.join(__dirname,'../themes',p.id+'.json'),'utf8'),JSON.stringify(theme(p),null,2)+'\n');
    for(const [key,value] of Object.entries(p)){
      if(key!=='id'&&key!=='name') assert.match(value,/^#[0-9a-f]{6}$/i);
    }
  }
});
