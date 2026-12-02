// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compileRecipe}=require('../src/runtime/compile.ts');
const recipe=(method,ingredients='2 g sugar\n3 eggs')=>'Cream.\n\nIngredients.\n'+ingredients+'\n\nMethod.\n'+method;
test('compile exact operands, initial values and explicit utensils',()=>{
  const result=compileRecipe(recipe('Put sugar into the 2nd mixing bowl. Add eggs to the 2nd mixing bowl. Pour contents of the 2nd mixing bowl into the baking dish.')+'\n\nServes 1.');
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  const r=result.program.recipes[0];
  assert.deepEqual(r.ingredients.map(i=>i.initial),[2n,3n]);
  assert.deepEqual(r.instructions.map(i=>i.operation),['put','add','pour']);
  assert.equal(r.instructions[0].bowl,2);
  assert.equal(r.instructions[2].dish,1);
  assert.equal(r.serves,1n);
});
test('compile nested loop partners, early exits and independent decrements',()=>{
  const result=compileRecipe(recipe('Freeze sugar. Break eggs. Set aside. Beat eggs until broken. Beat sugar until frozen.'));
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  assert.deepEqual(result.program.recipes[0].instructions.map(i=>i.partner),[4,3,3,1,0]);
});
test('resolve auxiliary recipe index and latest repeated declaration',()=>{
  const result=compileRecipe(recipe('Serve with Velvet Sauce.','2 sugar\n5 sugar')+'\n\nVelvet Sauce.\n\nIngredients.\n9 ml cream\n\nMethod.\nPut cream into mixing bowl.');
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  assert.equal(result.program.recipes[0].ingredients[0].initial,5n);
  assert.equal(result.program.recipes[0].instructions[0].recipe,1);
});
test('refuse invalid or ambiguous source rather than execute recovery',()=>{
  for(const source of ['',recipe('Put sugar'),recipe('Put missing into mixing bowl.'),recipe('Freeze sugar.'),recipe('Set aside.'),recipe('Add the sugar.','2 sugar\n3 the sugar'),recipe('Put sugar into the 0th mixing bowl.'),recipe('Freeze sugar. Beat sugar until freezed.')]){
    const result=compileRecipe(source);
    assert.equal(result.ok,false,source);
    assert.ok(result.issues.length);
  }
});
test('undefined ingredients remain distinct from zero and units are not names',()=>{
  const result=compileRecipe(recipe('Fold caramel into mixing bowl. Add cinnamon.','caramel\n0 eggs\n2 pinches cinnamon'));
  assert.equal(result.ok,true,JSON.stringify(result.issues));
  assert.deepEqual(result.program.recipes[0].ingredients.map(i=>[i.name,i.initial]),[['caramel',null],['eggs',0n],['cinnamon',2n]]);
});
