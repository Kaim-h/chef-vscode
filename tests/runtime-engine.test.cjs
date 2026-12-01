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
test('unimplemented control flow fails closed in this checkpoint',()=>{
  assert.throws(()=>run(engine('2 sugar','Freeze sugar. Beat sugar until frozen.')),/not implemented/);
  assert.throws(()=>run(engine('2 sugar','Take sugar from refrigerator.')),/not implemented/);
});
