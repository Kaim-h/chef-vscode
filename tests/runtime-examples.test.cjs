// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {compileRecipe}=require('../src/runtime/compile.ts');
const {ChefRuntime}=require('../src/runtime/engine.ts');
const {driveRuntime}=require('../src/runtime/driver.ts');
const cases=[
  ['midnight-at-the-patisserie.chef',undefined,'Hi!1 1 1 1 '],
  ['refrigerator-sorbet.chef','20','41 '],
  ['refrigerator-sorbet.chef','-3','-5 '],
  ['refrigerator-sorbet.chef','0','1 ']
];
for(const [name,input,expected] of cases) test('executable showcase: '+name+' input='+input,async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../examples',name),'utf8');
  const compiled=compileRecipe(source);
  assert.equal(compiled.ok,true,JSON.stringify(compiled.issues));
  const runtime=new ChefRuntime(compiled.program);
  const chunks=[];
  let prompts=0;
  const result=await driveRuntime(runtime,{
    cancelled:()=>false,
    yieldControl:async()=>{},
    requestInput:async ingredient=>{assert.equal(ingredient,'fresh fruit');prompts++;return input;},
    write:chunk=>chunks.push(chunk)
  },4);
  assert.equal(result,'completed');
  assert.equal(chunks.join(''),expected);
  assert.equal(prompts,input===undefined?0:1);
});
