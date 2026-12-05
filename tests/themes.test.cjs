// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {theme,contributions}=require('../scripts/generate-themes.cjs');
const data=require('../themes/palettes.json');
const manifest=require('../package.json');
test('eighteen optional themes, Sorbet recommended first, no automatic theme setting',()=>{
  assert.equal(data.default,'sorbet');
  assert.equal(data.palettes.length,18);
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
  assert.equal(light.length,9);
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

test('all eighteen themes have readable line numbers, selection text and diagnostics',()=>{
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

function composite(bg,overlay) {
  const rgb=h=>h.slice(1,7).match(/../g).map(x=>parseInt(x,16));
  const alpha=overlay.length===9?parseInt(overlay.slice(7),16)/255:1;
  return '#'+rgb(bg).map((v,i)=>Math.round(v*(1-alpha)+rgb(overlay)[i]*alpha).toString(16).padStart(2,'0')).join('');
}
test('filled active line and occurrence backgrounds preserve syntax contrast',()=>{
  const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  for(const p of data.palettes){
    const c=theme(p).colors;
    const line=c['editor.lineHighlightBackground'];
    const roleColors=Object.entries(p).filter(([k,v])=>k!=='background'&&/^#[0-9a-f]{6}$/i.test(v)).map(([,v])=>v);
    assert.match(line,/^#[0-9a-f]{6}$/i);
    assert.ok(contrast(line,p.background)>=1.03,p.id+' visible line fill');
    assert.equal(c['editor.lineHighlightBorder'],'#00000000');
    for(const color of roleColors) assert.ok(contrast(color,line)>=4.5,p.id+' active line text');
    for(const k of ['wordHighlight','wordHighlightStrong','selectionHighlight']){
      const fill=c['editor.'+k+'Background'];
      assert.match(fill,/^#[0-9a-f]{8}$/i);
      assert.ok(parseInt(fill.slice(7),16)>0&&parseInt(fill.slice(7),16)<255);
      assert.equal(c['editor.'+k+'Border'],'#00000000');
      for(const base of [p.background,line]){
        const rendered=composite(base,fill);
        assert.ok(contrast(rendered,base)>contrast(line,p.background),p.id+' '+k+' stronger fill');
        for(const color of roleColors) assert.ok(contrast(color,rendered)>=4.5,p.id+' '+k+' text');
      }
    }
  }
});

test('three families each have three distinct dark/light intensity pairs',()=>{
  const families={
    confectionery:['bloom','sorbet','neon-confection'],
    literary:['folio','manuscript','illuminated'],
    classic:['classic-soft','classic','classic-vivid']
  };
  const expected=Object.values(families).flat().flatMap(id=>[id,id+'-light']);
  assert.deepEqual(data.palettes.map(p=>p.id).sort(),expected.sort());
  assert.equal(new Set(data.palettes.map(p=>p.name)).size,18);
  for(const ids of Object.values(families)){
    for(const suffix of ['','-light']){
      assert.equal(new Set(ids.map(id=>data.palettes.find(p=>p.id===id+suffix).background)).size,3);
    }
  }
  for(const id of ['prismatic','prismatic-light','orchard','orchard-light']){
    assert.equal(fs.existsSync(path.join(__dirname,'../themes',id+'.json')),false);
  }
});

 
// OKLab distances are a design guardrail for the five revised light presets,
// not a WCAG criterion or a guarantee of color-vision accessibility.
function oklab(hex) {
  const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
    .map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
  const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
  const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return [.2104542553*l+.793617785*m-.0040720468*s,
    1.9779984951*l-2.428592205*m+.4505937099*s,
    .0259040371*l+.7827717662*m-.808675766*s];
}
test('revised light palettes maintain chromatic richness and adjacent role separation',()=>{
  const roles=['recipe','section','instruction','flow','ingredient','number','dry','liquid','ambiguous','utensil'];
  const pairs=[['recipe','section'],['instruction','flow'],['instruction','ingredient'],
    ['ingredient','number'],['number','dry'],['number','liquid'],['dry','liquid'],
    ['dry','ambiguous'],['liquid','ambiguous'],['ingredient','utensil'],['flow','utensil'],['recipe','instruction']];
  for(const id of ['bloom-light','folio-light','manuscript-light','classic-soft-light','classic-light']){
    const p=data.palettes.find(p=>p.id===id);
    const colors=Object.fromEntries(roles.map(k=>[k,oklab(p[k])]));
    const mean=roles.reduce((sum,k)=>sum+Math.hypot(...colors[k].slice(1)),0)/roles.length;
    assert.ok(mean>=.10,id+' average chroma');
    for(const [a,b] of pairs){
      const distance=Math.hypot(...colors[a].map((v,i)=>v-colors[b][i]));
      assert.ok(distance>=.06,id+' '+a+' vs '+b+' OKLab distance '+distance);
    }
  }
});

test('final public theme names are distinct single words, with internal pair IDs retained',()=>{
  const pairs=[
    ['bloom','Bloom','Blossom'],['sorbet','Sorbet','Sherbet'],
    ['neon-confection','Bonbon','Gumdrop'],['folio','Mulberry','Vellum'],
    ['manuscript','Slate','Parchment'],['illuminated','Indigo','Papyrus'],
    ['classic-soft','Graphite','Chalk'],['classic','Charcoal','Ivory'],
    ['classic-vivid','Obsidian','Alabaster']
  ];
  for(const [id,dark,light] of pairs){
    assert.equal(data.palettes.find(p=>p.id===id).name,dark);
    assert.equal(data.palettes.find(p=>p.id===id+'-light').name,light);
  }
  for(const p of data.palettes) assert.match(p.name,/^[A-Za-z]+$/);
});

test('all palettes supply standard syntax rules and retain Chef-specific mappings',()=>{
  for(const p of data.palettes){
    const generated=theme(p);
    const scopes=new Map(generated.tokenColors.flatMap(r=>r.scope.map(s=>[s,r.settings.foreground])));
    const expected={comment:'comment',string:'dry','constant.numeric':'number',keyword:'section','keyword.control':'flow','keyword.operator':'instruction','entity.name.function':'recipe','entity.name.type':'utensil','variable.parameter':'liquid','variable.other.property':'ambiguous','entity.name.tag':'section','entity.other.attribute-name':'liquid','markup.heading':'section','variable.other.ingredient.chef':'ingredient','keyword.other.instruction.chef':'instruction','entity.name.function.recipe.chef':'recipe'};
    for(const [scope,role] of Object.entries(expected)) assert.equal(scopes.get(scope),p[role],p.id+' '+scope);
    assert.ok(new Set(['comment','string','constant.numeric','keyword','entity.name.function'].map(s=>scopes.get(s))).size>=3,p.id+' syntax variety');
    for(const [type,role] of Object.entries({variable:'ingredient',parameter:'liquid',function:'recipe',method:'recipe',class:'utensil',property:'ambiguous',string:'dry',number:'number',keyword:'section'})) assert.equal(generated.semanticTokenColors[type].foreground,p[role],p.id+' '+type);
    assert.deepEqual(generated.semanticTokenColors['chefIngredient:chef'],{foreground:p.ingredient,bold:false,italic:false});
  }
});

test('Chef and general syntax definitions are independent and preserve all Chef styles',()=>{
  const chef=require('../scripts/theme-chef.cjs');
  const general=require('../scripts/theme-general.cjs');
  for(const [,scopes] of general.rules) assert.ok(scopes.every(s=>!s.includes('.chef')));
  for(const [,scopes] of chef.rules) assert.ok(scopes.every(s=>s.endsWith('.chef')));
  for(const p of data.palettes){
    const generated=theme(p);
    assert.deepEqual(generated.tokenColors.slice(-chef.rules.length),chef.rules.map(([role,scope,style])=>({scope,settings:{foreground:p[role],fontStyle:style||''}})));
    assert.equal(generated.semanticTokenColors.string.foreground,p.dry);
  }
});

test('general declaration and mapping roles retain palette separation',()=>{
  for(const p of data.palettes){
    const t=theme(p);
    const scopes=new Map(t.tokenColors.flatMap(r=>r.scope.map(s=>[s,r.settings.foreground])));
    for(const [scope,role] of Object.entries({'storage.modifier':'flow','keyword.other.create.sql':'flow','storage.type':'ingredient','source.cs keyword.type':'ingredient','support.type.sql':'ingredient','entity.name.tag.yaml':'ingredient','meta.mapping.key.yaml string':'ingredient'})) assert.equal(scopes.get(scope),p[role],p.id+' '+scope);
    assert.equal(t.semanticTokenColors.modifier.foreground,p.flow);
    assert.notEqual(p.recipe,p.ingredient,p.id+' type/function separation');
    assert.notEqual(p.recipe,p.flow,p.id+' modifier/function separation');
    assert.notEqual(p.number,p.ingredient,p.id+' key/number separation');
  }
});

// Language-specific hierarchy changes must not replace the shared mappings.
test('targeted C++, C# and Java scope refinements preserve existing roles',()=>{
  for(const p of data.palettes){
    const scopes=new Map(theme(p).tokenColors.flatMap(r=>r.scope.map(s=>[s,r.settings.foreground])));
    for(const [scope,role] of Object.entries({"source.cpp entity.name.scope-resolution":"utensil","variable.other.enummember.cpp":"number","meta.interpolation.cs":"foreground","punctuation.definition.interpolation.begin.cs":"instruction","punctuation.definition.interpolation.end.cs":"instruction","variable.other.object.property.cs":"ambiguous","storage.modifier.java":"section"})) assert.equal(scopes.get(scope),p[role],p.id+' '+scope);
    assert.notEqual(p.section,p.flow,p.id+' Java modifier/control separation');
    assert.notEqual(p.dry,p.instruction,p.id+' interpolation delimiters');
    assert.notEqual(p.dry,p.ambiguous,p.id+' interpolation properties');
  }
});
