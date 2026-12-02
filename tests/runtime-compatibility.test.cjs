// SPDX-License-Identifier: GPL-3.0-only
// Test-only runner. No external interpreter is shipped or invoked by the extension.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {compileRecipe}=require('../src/runtime/compile.ts');
const {ChefRuntime}=require('../src/runtime/engine.ts');
const fixtures=require('./fixtures/runtime-compatibility.json');
for(const fixture of fixtures) test('native compatibility: '+fixture.id,()=>{
  const result=compileRecipe(fixture.source);
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  const runtime=new ChefRuntime(result.program,{input:''});
  while(runtime.step()){}
  assert.equal(runtime.status().done,true);
  assert.equal(runtime.status().output,fixture.native);
});
const classpath=process.env.CHEF_JAVA_COMPARISON_CLASSPATH;
if(classpath) for(const fixture of fixtures) test('pinned Java comparison: '+fixture.id,()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'chef-compare-'));
  try{
    const file=path.join(dir,'recipe.chef');
    fs.writeFileSync(file,fixture.source);
    const result=spawnSync('java',['-Dfile.encoding=UTF-8','-cp',classpath,'interpreter.Chef',file],{encoding:'utf8',timeout:5000,maxBuffer:65536,input:''});
    assert.ifError(result.error);
    if(fixture.javaError){
      assert.notEqual(result.status,0);
      assert.ok(result.stderr.includes(fixture.javaError),result.stderr);
    }else{
      assert.equal(result.status,0,result.stderr);
      assert.equal(result.stdout.replace(/\r\n/g,'\n'),fixture.java);
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
