// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {compileRecipe}=require('../src/runtime/compile.ts');
const {ChefRuntime}=require('../src/runtime/engine.ts');
const {driveRuntime}=require('../src/runtime/driver.ts');
const cases=[
  ['a-stack-of-pancakes.chef',[],'   _______\n  (|_|__|_)\n  (|____|_)\n  (|______)\n  (_______)\n'],
  ['midnight-at-the-patisserie.chef',[],'Hi!\n1 2 2 1 3 3 1 4 4 12 '],
  ['refrigerator-sorbet.chef',['20','2'],'41 20 \n'],
  ['refrigerator-sorbet.chef',['-3','2'],'-5 -2 \n'],
  ['refrigerator-sorbet.chef',['0','0'],'1 '],
  ['refrigerator-sorbet.chef',['5','3'],'11 3 \n'],
  ['refrigerator-sorbet.chef',['5 3'],'11 3 \n']
];
for(const [name,inputs,expected] of cases) test('executable showcase: '+name+' input='+inputs.join(','),async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../examples',name),'utf8');
  const compiled=compileRecipe(source);
  assert.equal(compiled.ok,true,JSON.stringify(compiled.issues));
  const runtime=new ChefRuntime(compiled.program);
  const chunks=[],prompts=[];
  const result=await driveRuntime(runtime,{
    cancelled:()=>false,
    yieldControl:async()=>{},
    requestInput:async ingredient=>{
      prompts.push(ingredient);
      assert.ok(prompts.length<=inputs.length,'unexpected input request');
      return inputs[prompts.length-1];
    },
    write:chunk=>chunks.push(chunk)
  },4);
  assert.equal(result,'completed');
  assert.equal(chunks.join(''),expected);
  assert.deepEqual(prompts,['fresh fruit','waiting guests'].slice(0,inputs.length));
});

// Exercise the exact published README example so documentation cannot drift.
test('README greeting serves exactly Hi!',async()=>{
  const readme=fs.readFileSync(path.join(__dirname,'../README.md'),'utf8');
  const match=readme.match(/\x60\x60\x60chef\r?\n(A Little Greeting\.[\s\S]*?)\r?\n\x60\x60\x60/);
  assert.ok(match,'README greeting recipe is missing');
  const compiled=compileRecipe(match[1]);
  assert.equal(compiled.ok,true,JSON.stringify(compiled.issues));
  const chunks=[];
  const result=await driveRuntime(new ChefRuntime(compiled.program),{
    cancelled:()=>false,
    yieldControl:async()=>{},
    requestInput:async()=>assert.fail('unexpected input request'),
    write:chunk=>chunks.push(chunk)
  },4);
  assert.equal(result,'completed');
  assert.equal(chunks.join(''),'Hi!');
});
