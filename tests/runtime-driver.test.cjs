// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compileRecipe}=require('../src/runtime/compile.ts');
const {ChefRuntime}=require('../src/runtime/engine.ts');
const {driveRuntime}=require('../src/runtime/driver.ts');
function runtime(method,ingredients='2 sugar',serves=''){
  const result=compileRecipe('Cream.\n\nIngredients.\n'+ingredients+'\n\nMethod.\n'+method+(serves?'\n\nServes '+serves+'.':''));
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  return new ChefRuntime(result.program);
}
function host(overrides={}){
  return {cancelled:()=>false,yieldControl:async()=>{},requestInput:async()=>undefined,write:()=>{},...overrides};
}
test('driver requests input, resumes and emits output exactly once',async()=>{
  const r=runtime('Take sugar from refrigerator. Put sugar into mixing bowl. Pour contents of the mixing bowl into the baking dish.','ml sugar','1');
  const prompts=[],chunks=[];
  let yields=0;
  assert.equal(await driveRuntime(r,host({requestInput:async name=>{prompts.push(name);return '65';},write:text=>chunks.push(text),yieldControl:async()=>{yields++;}}),1),'completed');
  assert.deepEqual(prompts,['sugar']);
  assert.equal(chunks.join(''),'A');
  assert.ok(yields>0);
});
test('cancellation yields during loops and stops before further steps',async()=>{
  const r=runtime('Freeze sugar. Beat until frozen.');
  let cancelled=false,yields=0;
  assert.equal(await driveRuntime(r,host({cancelled:()=>cancelled,yieldControl:async()=>{yields++;cancelled=true;}}),4),'cancelled');
  assert.equal(yields,1);
  assert.equal(r.status().done,false);
});
test('input dismissal cancels; cancellation during prompt ignores late input',async()=>{
  for(const late of [false,true]){
    const r=runtime('Take sugar from refrigerator.');
    let cancelled=false;
    assert.equal(await driveRuntime(r,host({cancelled:()=>cancelled,requestInput:async()=>{cancelled=late;return late?'7':undefined;}})),'cancelled');
    assert.equal(r.snapshot().ingredients.get('sugar').value,2n);
  }
});
test('partial output survives runtime error and is not duplicated',async()=>{
  const r=runtime('Put sugar into mixing bowl. Put cream into mixing bowl. Pour contents of the mixing bowl into the baking dish.','55296 ml sugar\n65 ml cream','1');
  const chunks=[];
  await assert.rejects(driveRuntime(r,host({write:text=>chunks.push(text)})),/Unicode/);
  assert.deepEqual(chunks,['A']);
});
test('pre-cancelled runs do not execute; invalid batch rejected',async()=>{
  const r=runtime('Put sugar into mixing bowl.');
  assert.equal(await driveRuntime(r,host({cancelled:()=>true})),'cancelled');
  assert.equal(r.status().instruction,0);
  await assert.rejects(driveRuntime(r,host(),0),/Invalid execution batch/);
});
