// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compileRecipe}=require('../src/runtime/compile.ts');
const {ChefRuntime}=require('../src/runtime/engine.ts');
const {DebugSource}=require('../src/runtime/debug-source.ts');
function compile(source){
  const result=compileRecipe(source);
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  return result.program;
}
const source='Main.\r\n\r\nIngredients.\r\n2 g sugar\r\n\r\nMethod.\r\nPut sugar into mixing bowl. Serve with Glaze.\r\nPour contents of the mixing bowl into\r\nthe baking dish.\r\n\r\nServes 1.\r\n\r\nGlaze.\r\n\r\nIngredients.\r\n3 g sugar\r\n\r\nMethod.\r\nPut sugar into mixing bowl.\r\nRefrigerate.\r\n';
test('breakpoints resolve same-line sentences and multiline instructions without crossing recipes',()=>{
  const program=compile(source), map=new DebugSource(source,program);
  assert.deepEqual(map.resolve({line:7}),{verified:true,line:7,column:1,recipeIndex:0,instruction:0});
  assert.equal(map.resolve({line:7,column:29}).instruction,1);
  assert.equal(map.resolve({line:9}).instruction,2);
  assert.equal(map.resolve({line:9}).line,8);
  for(const line of [1,4,5,6,10,11,13,18])assert.equal(map.resolve({line}).verified,false);
  assert.equal(map.resolve({line:19}).recipeIndex,1);
  assert.equal(map.resolve({line:0}).verified,false);
  assert.equal(map.resolve({line:7,column:1000}).verified,false);
  assert.deepEqual(map.position(source.indexOf('Serve with')),{line:7,column:28});
});
test('source positions use UTF-16 and preserve CRLF, CR, LF and trailing empty lines',()=>{
  const map=new DebugSource('😀a\r\nb\rc\n',{recipes:[]});
  assert.deepEqual(map.position(2),{line:1,column:3});
  assert.deepEqual(map.position(4),{line:1,column:4});
  assert.deepEqual(map.position(5),{line:2,column:1});
  assert.deepEqual(map.position(9),{line:4,column:1});
  assert.throws(()=>map.position(10),RangeError);
});
test('frame observations preserve suspended call site, local scope and detached utensil data',()=>{
  const program=compile(source), runtime=new ChefRuntime(program);
  runtime.step();runtime.step();
  const frames=runtime.frameSnapshots();
  assert.deepEqual(frames.map(f=>[f.recipeIndex,f.instruction,f.depth]),[[1,0,2],[0,1,1]]);
  assert.equal(frames[0].ingredients.get('sugar').value,3n);
  assert.equal(frames[1].ingredients.get('sugar').value,2n);
  assert.deepEqual(frames[1].range,program.recipes[0].instructions[1].range);
  frames[0].bowls.get(1)[0].number=99n;
  frames[1].ingredients.get('sugar').value=99n;
  assert.equal(runtime.frameSnapshots()[0].bowls.get(1)[0].number,2n);
  assert.equal(runtime.frameSnapshots()[1].ingredients.get('sugar').value,2n);
  runtime.step();runtime.step();
  assert.equal(runtime.location().instruction,2);
  runtime.step();
  assert.equal(source.slice(runtime.location().range.start,runtime.location().range.end),'Serves 1.');
  runtime.step();assert.equal(runtime.status().done,true);
});
test('Take suspension retains location; implicit completion is recipe end',()=>{
  const s='Input.\n\nIngredients.\nsugar\n\nMethod.\nTake sugar from refrigerator.';
  const program=compile(s), runtime=new ChefRuntime(program);
  const before=runtime.location();
  assert.equal(runtime.step(),false);
  assert.deepEqual(runtime.location(),before);
  runtime.supplyInput('7');runtime.step();
  assert.deepEqual(runtime.location().range,{start:program.recipes[0].range.end,end:program.recipes[0].range.end});
  runtime.step();assert.equal(runtime.status().done,true);
});
