// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {theme,contributions}=require('../scripts/generate-themes.cjs');
const data=require('../themes/palettes.json');
const manifest=require('../package.json');
test('ten optional themes, Sorbet recommended first, no automatic theme setting',()=>{
  assert.equal(data.default,'sorbet');
  assert.equal(data.palettes.length,10);
  assert.deepEqual(manifest.contributes.themes,contributions());
  assert.equal(contributions()[0].label,'Chef Sorbet');
  assert.equal(manifest.contributes.configurationDefaults?.['workbench.colorTheme'],undefined);
});
test('generated themes match palette data and shared rules',()=>{
  for(const p of data.palettes){
    assert.equal(fs.readFileSync(path.join(__dirname,'../themes',p.id+'.json'),'utf8'),JSON.stringify(theme(p),null,2)+'\n');
    for(const [key,value] of Object.entries(p)){
      if(key!=='id'&&key!=='name'&&key!=='type') assert.match(value,/^#[0-9a-f]{6}$/i);
    }
  }
});

function luminance(hex) {
  const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
    .map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
}
test('light counterparts preserve hue roles and meet 5:1 editor text contrast design floor',()=>{
  const light=data.palettes.filter(p=>p.type==='light');
  assert.equal(light.length,5);
  for(const p of light){
    assert.ok(data.palettes.some(d=>d.id+'-light'===p.id&&!d.type));
    assert.equal(theme(p).type,'light');
    assert.equal(contributions().find(c=>c.path==='./themes/'+p.id+'.json').uiTheme,'vs');
    for(const [k,v] of Object.entries(p)){
      if(['id','name','type','background'].includes(k)) continue;
      const a=luminance(v),b=luminance(p.background);
      assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=5,p.id+' '+k);
    }
  }
});

test('all ten themes have readable line numbers, selection text and diagnostics',()=>{
  const ui=require('../themes/editor-colors.json');
  assert.deepEqual(Object.keys(ui).sort(),data.palettes.map(p=>p.id).sort());
  const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  for(const p of data.palettes){
    const c=theme(p).colors;
    for(const k of ['editorLineNumber.foreground','editorLineNumber.activeForeground','editorError.foreground','editorWarning.foreground','editorInfo.foreground','editorHint.foreground','editorCursor.foreground']){
      assert.match(c[k],/^#[0-9a-f]{6}$/i);
      assert.ok(contrast(c[k],p.background)>=4.5,p.id+' '+k);
    }
    assert.ok(contrast(c['editorLineNumber.activeForeground'],p.background)>contrast(c['editorLineNumber.foreground'],p.background),p.id);
    assert.ok(contrast(c['editor.selectionForeground'],c['editor.selectionBackground'])>=4.5,p.id+' selected text');
    assert.equal(c['editor.background'],p.background);
    assert.equal(c['editor.foreground'],p.foreground);
  }
});
