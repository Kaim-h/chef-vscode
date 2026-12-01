// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compileRecipe}=require('../src/runtime/compile.ts');
const {ChefRuntime,ChefRuntimeError}=require('../src/runtime/engine.ts');
const source=(ingredients,method,serves='')=>'Cream.\n\nIngredients.\n'+ingredients+'\n\nMethod.\n'+method+(serves?'\n\nServes '+serves+'.':'');
function engine(ingredients,method,serves='',options={}){
  const result=compileRecipe(source(ingredients,method,serves));
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  return new ChefRuntime(result.program,options);
}
function run(runtime){while(runtime.step()){} return runtime.snapshot();}
const values=stack=>stack.map(v=>v.number);
test('arithmetic keeps top designation, uses exact integers and truncates division toward zero',()=>{
  const runtime=engine('2 g sugar\n7 ml cream\n3 eggs','Put cream into mixing bowl. Add sugar. Combine eggs. Remove sugar. Divide eggs. Pour contents of the mixing bowl into the baking dish.','1');
  const state=run(runtime);
  assert.deepEqual(values(state.bowls.get(1)),[8n]);
  assert.equal(state.output,String.fromCodePoint(8));
  const negative=run(engine('2 sugar\n7 eggs\n3 flour','Put sugar into mixing bowl. Remove eggs. Divide flour. Pour contents of the mixing bowl into the baking dish.','1'));
  assert.equal(negative.output,'-1 ');
});
test('fold copies value and designation; put and pour are independent copies',()=>{
  const runtime=engine('65 ml cream\ncaramel\n2 sugar','Put cream into mixing bowl. Fold caramel into mixing bowl. Put caramel into mixing bowl. Pour contents of the mixing bowl into the baking dish. Add sugar. Liquefy cream. Clean mixing bowl.','1');
  const state=run(runtime);
  assert.equal(state.output,'A');
  assert.equal(state.ingredients.get('caramel').value,65n);
  assert.equal(state.ingredients.get('caramel').measure,'liquid');
  assert.equal(state.bowls.has(1),false);
});
test('add dry ingredients ignores unspecified and ambiguous measures, uses latest declarations',()=>{
  const state=run(engine('2 g sugar\n5 g sugar\n3 pinches cinnamon\n9 ml cream\n7 cups flour\n4 eggs','Add dry ingredients. Pour contents of the mixing bowl into the baking dish.','1'));
  assert.equal(state.output,'8 ');
});
test('stir rotates top down and clamps depth; mix uses injected randomness',()=>{
  const runtime=engine('1 sugar\n2 eggs\n3 flour\n9 turns','Put sugar into mixing bowl. Put eggs into mixing bowl. Put flour into mixing bowl. Stir the mixing bowl for 1 minutes. Stir turns into the mixing bowl. Mix the mixing bowl well.','',{random:()=>0});
  for(let i=0;i<4;i++)runtime.step();
  assert.deepEqual(values(runtime.snapshot().bowls.get(1)),[1n,3n,2n]);
  runtime.step();
  assert.deepEqual(values(runtime.snapshot().bowls.get(1)),[2n,1n,3n]);
  runtime.step();
  assert.deepEqual(values(runtime.snapshot().bowls.get(1)),[1n,3n,2n]);
});
test('dish output is ordered by ordinal, top first, with appended copies',()=>{
  const state=run(engine('65 ml alpha\n66 ml beta\n3 sugar','Put alpha into the 2nd mixing bowl. Pour contents of the 2nd mixing bowl into the 2nd baking dish. Put beta into the 2nd mixing bowl. Pour contents of the 2nd mixing bowl into the 2nd baking dish. Put sugar into the 1st mixing bowl. Pour contents of the 1st mixing bowl into the 1st baking dish.','2'));
  assert.equal(state.output,'3 BAA');
  assert.deepEqual(values(state.bowls.get(2)),[65n,66n]);
  assert.equal(state.dishes.get(2).length,0);
});
test('liquefy ingredient and contents affect only their own cells; supports supplementary Unicode',()=>{
  const state=run(engine('128512 sugar\n65 cream','Put sugar into mixing bowl. Liquefy sugar. Put sugar into mixing bowl. Put cream into the 2nd mixing bowl. Liquefy contents of the 2nd mixing bowl. Pour contents of the 2nd mixing bowl into the baking dish. Pour contents of the mixing bowl into the baking dish.','1'));
  assert.equal(state.output,'😀128512 A');
});
test('refrigerate terminates without implicit Serves and supports explicit output',()=>{
  const method='Put sugar into mixing bowl. Pour contents of the mixing bowl into the baking dish. ';
  assert.equal(run(engine('3 sugar',method+'Refrigerate. Put sugar into mixing bowl.','1')).output,'');
  assert.equal(run(engine('3 sugar',method+'Refrigerate for 1 hours. Put sugar into mixing bowl.','2')).output,'3 ');
});
test('undefined read, underflow, zero division and invalid Unicode are source-linked terminal errors',()=>{
  for(const [ingredients,method,pattern,serves] of [
    ['sugar','Put sugar into mixing bowl.',/Undefined ingredient/,''],
    ['2 sugar','Fold sugar into mixing bowl.',/empty/,''],
    ['2 sugar\n0 eggs','Put sugar into mixing bowl. Divide eggs.',/Division by zero/,''],
    ['55296 ml sugar','Put sugar into mixing bowl. Pour contents of the mixing bowl into the baking dish.',/Unicode/,'1'],
    ['g sugar','Add dry ingredients.',/Undefined dry ingredient/,'']
  ]){
    const runtime=engine(ingredients,method,serves);
    let failure;
    assert.throws(()=>run(runtime),error=>{
      failure=error;
      assert.ok(error instanceof ChefRuntimeError);
      assert.match(error.message,pattern);
      assert.equal(error.recipe,'Cream');
      assert.ok(error.range.end>error.range.start);
      return true;
    });
    assert.throws(()=>runtime.step(),error=>error===failure);
  }
});
test('step, work, cells, output and numeric limits fail explicitly',()=>{
  const method='Put sugar into mixing bowl. Put sugar into mixing bowl. Pour contents of the mixing bowl into the baking dish.';
  for(const [limits,pattern] of [[{steps:1},/Instruction limit/],[{work:1},/work limit/],[{cells:1},/cell limit/],[{output:1},/Output size/]]){
    assert.throws(()=>run(engine('2 sugar',method,'1',{limits})),pattern);
  }
  assert.throws(()=>run(engine('7 sugar','Put sugar into mixing bowl. Combine sugar.','',{limits:{bits:3}})),/Numeric size/);
});
test('sparse high ordinals do not iterate absent dishes; snapshots are detached',()=>{
  const runtime=engine('2 sugar','Put sugar into the 9007199254740991st mixing bowl. Pour contents of the 9007199254740991st mixing bowl into the 9007199254740991st baking dish.','9007199254740991');
  runtime.step();
  const snap=runtime.snapshot();
  snap.bowls.get(9007199254740991)[0].number=999n;
  snap.ingredients.get('sugar').value=999n;
  assert.equal(run(runtime).output,'2 ');
});
test('loop skips zero, decrements and rechecks the opening condition',()=>{
  const state=run(engine('3 sugar\n0 eggs\n7 flour','Freeze eggs. Put flour into mixing bowl. Beat eggs until frozen. Weave sugar. Put sugar into mixing bowl. Beat sugar until woven. Pour contents of the mixing bowl into the baking dish.','1'));
  assert.equal(state.output,'1 2 3 ');
  assert.equal(state.ingredients.get('sugar').value,0n);
});
test('independent decrement and condition updates, closing verb is arbitrary',()=>{
  const state=run(engine('2 sugar\n4 eggs\n0 cream','Weave sugar. Put cream into mixing bowl. Fold sugar into mixing bowl. Bake eggs until woven.'));
  assert.equal(state.ingredients.get('sugar').value,0n);
  assert.equal(state.ingredients.get('eggs').value,3n);
});
test('nested Set aside skips inner decrement, preserves outer loop',()=>{
  const state=run(engine('2 sugar\n3 eggs','Freeze sugar. Break eggs. Put eggs into mixing bowl. Set aside. Beat eggs until broken. Beat sugar until frozen.'));
  assert.deepEqual(values(state.bowls.get(1)),[3n,3n]);
  assert.equal(state.ingredients.get('eggs').value,3n);
  assert.equal(state.ingredients.get('sugar').value,0n);
});
test('nonterminating and undefined loops are bounded or fail explicitly',()=>{
  assert.throws(()=>run(engine('2 sugar','Freeze sugar. Beat until frozen.','',{limits:{steps:8}})),/Instruction limit/);
  assert.throws(()=>run(engine('sugar','Freeze sugar. Beat sugar until frozen.')), /Undefined ingredient/);
});
test('input suspends without advancing and resumes with signed integer tokens',()=>{
  const runtime=engine('ml sugar\ncream','Take sugar from refrigerator. Take cream from refrigerator. Put sugar into mixing bowl. Put cream into mixing bowl.');
  assert.equal(runtime.step(),false);
  assert.equal(runtime.snapshot().awaitingInput,'sugar');
  assert.equal(runtime.snapshot().done,false);
  assert.equal(runtime.snapshot().instruction,0);
  runtime.supplyInput('  +65\n-2 ');
  const state=run(runtime);
  assert.deepEqual(values(state.bowls.get(1)),[65n,-2n]);
  assert.equal(state.ingredients.get('sugar').measure,'liquid');
  assert.equal(state.awaitingInput,null);
});
test('finite input reports exhaustion, invalid tokens, size and numeric overflow',()=>{
  const method='Take sugar from refrigerator.';
  for(const [input,pattern] of [['',/End of numeric input/],['2.5',/Invalid integer/],['oops',/Invalid integer/]])
    assert.throws(()=>run(engine('sugar',method,'',{input})),pattern);
  assert.throws(()=>run(engine('sugar',method,'',{input:'999',limits:{bits:3}})),/Numeric size/);
  assert.throws(()=>engine('sugar',method,'',{input:'123',limits:{input:2}}),/Input size/);
  const runtime=engine('sugar',method);
  runtime.step();
  runtime.closeInput();
  assert.throws(()=>runtime.step(),/End of numeric input/);
});
function program(source,options={}){
  const result=compileRecipe(source);
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  return new ChefRuntime(result.program,options);
}
test('auxiliary receives isolated bowl/dish copies and returns first bowl in order',()=>{
  const runtime=program(source('1 sugar\n2 eggs','Put sugar into mixing bowl. Put eggs into the 2nd mixing bowl. Pour contents of the 2nd mixing bowl into the baking dish. Serve with Sauce. Pour contents of the mixing bowl into the baking dish.','1')+'\n\nSauce.\n\nIngredients.\n3 sugar\n4 cream\n\nMethod.\nPut sugar into mixing bowl. Put cream into mixing bowl. Clean the 2nd mixing bowl. Pour contents of the mixing bowl into the baking dish.');
  for(let i=0;i<4;i++)runtime.step();
  assert.equal(runtime.snapshot().recipe,'Sauce');
  assert.equal(runtime.snapshot().depth,2);
  assert.deepEqual(values(runtime.snapshot().bowls.get(1)),[1n]);
  const state=run(runtime);
  assert.equal(state.recipe,'Cream');
  assert.equal(state.depth,1);
  assert.equal(state.ingredients.get('sugar').value,1n);
  assert.deepEqual(values(state.bowls.get(1)),[1n,1n,3n,4n]);
  assert.deepEqual(values(state.bowls.get(2)),[2n]);
  assert.equal(state.output,'4 3 1 1 2 ');
});
test('auxiliary Refrigerate outputs its own dish then returns without ending caller',()=>{
  const runtime=program(source('1 sugar','Serve with Sauce. Put sugar into mixing bowl. Pour contents of the mixing bowl into the baking dish.','1')+'\n\nSauce.\n\nIngredients.\n65 ml cream\n\nMethod.\nPut cream into mixing bowl. Pour contents of the mixing bowl into the baking dish. Refrigerate for 1 hours. Clean mixing bowl.\n\nServes 1.');
  assert.equal(run(runtime).output,'A1 A');
});
test('nested calls share input, output and resource limits',()=>{
  const text=source('sugar','Serve with Sauce. Take sugar from refrigerator. Put sugar into mixing bowl. Pour contents of the mixing bowl into the baking dish.','1')+'\n\nSauce.\n\nIngredients.\ncream\n\nMethod.\nServe with Syrup. Take cream from refrigerator. Put cream into mixing bowl.\n\nSyrup.\n\nIngredients.\njam\n\nMethod.\nTake jam from refrigerator. Put jam into mixing bowl.';
  assert.equal(run(program(text,{input:'1 2 3'})).output,'3 2 1 ');
  assert.throws(()=>run(program(text,{input:'1 2 3',limits:{depth:2}})),/call depth/);
  assert.throws(()=>run(program(text,{input:'1 2 3',limits:{cells:2}})),/cell limit/);
});
test('recursive calls use bounded explicit frames, not JS recursion',()=>{
  const text=source('2 sugar','Serve with Cream.');
  assert.throws(()=>run(program(text,{limits:{depth:4}})),/call depth/);
});
