// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compileRecipe}=require('../src/runtime/compile.ts');
const {ChefRuntime}=require('../src/runtime/engine.ts');
const {DebugSource}=require('../src/runtime/debug-source.ts');
const {DebugController}=require('../src/runtime/debug-controller.ts');
const {DebugInspection}=require('../src/runtime/debug-inspection.ts');

const source='Main.\n\nIngredients.\n2147483648 g sugar\n72 ml cream\nspoon\n\nMethod.\nPut sugar into mixing bowl.\nPut cream into mixing bowl.\nPut cream into 3rd mixing bowl.\nPour contents of the mixing bowl into the baking dish.\nServe with Glaze.\n\nServes 1.\n\nGlaze.\n\nIngredients.\n3 g sugar\n\nMethod.\nRefrigerate.\n';
function setup(s=source){
  const result=compileRecipe(s);
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  const runtime=new ChefRuntime(result.program);
  const map=new DebugSource(s,result.program),inspection=new DebugInspection();
  const controller=new DebugController(runtime,{
    emit:e=>{if(e.kind==='stopped')inspection.capture(controller,map);
      else if(e.kind==='continued'||e.kind==='terminated')inspection.clear();},
    yieldControl:async()=>{},requestInput:async()=>undefined,cancelInput:()=>{}
  });
  return {controller,inspection,map};
}
test('stack frames show suspended caller, local ingredients and top-first utensil cells',async()=>{
  const {controller:c,inspection:i}=setup();
  await c.start(true);
  for(let n=0;n<5;n++)await c.resume('stepIn');
  const trace=i.stackTrace();
  assert.equal(trace.totalFrames,2);
  assert.deepEqual(trace.stackFrames.map(f=>[f.name,f.line]),[['Glaze',22],['Main',13]]);
  const [child,parent]=trace.stackFrames;
  const scopes=i.scopes(parent.id);
  assert.deepEqual(scopes.map(s=>s.name),['Ingredients','Mixing bowls','Baking dishes']);
  assert.deepEqual(i.variables(scopes[0].variablesReference).map(v=>[v.name,v.value,v.type]),
    [['sugar','2147483648','dry'],['cream','72','liquid'],['spoon','undefined','unspecified']]);
  assert.equal(i.variables(i.scopes(child.id)[0].variablesReference)[0].value,'3');
  const bowls=i.variables(scopes[1].variablesReference);
  assert.deepEqual(bowls.map(v=>v.name),['Mixing bowl 1','Mixing bowl 3']);
  assert.deepEqual(i.variables(bowls[0].variablesReference,'indexed').map(v=>[v.name,v.value,v.type]),
    [['[0]','72','liquid'],['[1]','2147483648','dry']]);
  const dishes=i.variables(scopes[2].variablesReference);
  assert.equal(dishes[0].name,'Baking dish 1');
  assert.equal(i.variables(dishes[0].variablesReference)[0].value,'72');
  assert.doesNotThrow(()=>JSON.stringify({trace,scopes,bowls,dishes}));
});
test('paging and stable references; stale handles fail after a step',async()=>{
  const {controller:c,inspection:i}=setup();
  await c.start(true);
  await c.resume('stepIn');await c.resume('stepIn');
  const frame=i.stackTrace().stackFrames[0];
  const scope=i.scopes(frame.id)[1];
  const bowl=i.variables(scope.variablesReference)[0];
  assert.equal(i.variables(scope.variablesReference)[0].variablesReference,bowl.variablesReference);
  assert.deepEqual(i.variables(bowl.variablesReference,'indexed',1,1).map(v=>v.value),['2147483648']);
  assert.deepEqual(i.variables(bowl.variablesReference,'named'),[]);
  assert.deepEqual(i.variables(bowl.variablesReference,'indexed',20,1),[]);
  assert.throws(()=>i.variables(bowl.variablesReference,'indexed',-1,1),RangeError);
  assert.throws(()=>i.variables(0),/Unknown/);
  await c.resume('stepIn');
  assert.throws(()=>i.scopes(frame.id),/stale/);
  assert.throws(()=>i.variables(bowl.variablesReference),/stale/);
  assert.notEqual(i.stackTrace().stackFrames[0].id,frame.id);
  c.terminate();assert.throws(()=>i.stackTrace(),/not available/);
});
test('empty scopes and frame paging are explicit',async()=>{
  const {controller:c,inspection:i}=setup();
  await c.start(true);
  assert.deepEqual(i.stackTrace(1,1),{stackFrames:[],totalFrames:1});
  const scopes=i.scopes(i.stackTrace().stackFrames[0].id);
  assert.equal(scopes[1].namedVariables,0);
  assert.deepEqual(i.variables(scopes[1].variablesReference),[]);
  assert.throws(()=>i.stackTrace(0,-1),RangeError);
  const first=i.variables(scopes[0].variablesReference)[0];
  first.value='changed';
  assert.equal(i.variables(scopes[0].variablesReference)[0].value,'2147483648');
});
