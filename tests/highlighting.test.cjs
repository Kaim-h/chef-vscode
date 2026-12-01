// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {analyzeDocument}=require('../src/semantic/model.ts');
const {ingredientReferenceRanges}=require('../src/semantic/highlighting.ts');
test('resolved references only, preserving scope and exact offsets',()=>{
  const source=['Cream.','','Ingredients.','2 g brown sugar','3 eggs','4 g the eggs','','Method.','Put brown sugar into mixing bowl. Add the eggs. Put missing into mixing bowl.','Serve with Sauce.','','Sauce.','','Ingredients.','9 g butter','','Method.','Put butter into mixing bowl. Put brown sugar into mixing bowl.'].join('\r\n');
  const ranges=ingredientReferenceRanges(analyzeDocument(source));
  assert.deepEqual(ranges.map(r=>source.slice(r.start,r.end)),['brown sugar','butter']);
  assert.equal(ranges[0].start,source.indexOf('Put brown sugar')+4);
  assert.equal(ranges[1].start,source.indexOf('Put butter')+4);
});
test('incomplete sentences and ambiguous article names are not colored',()=>{
  const prefix='Cream.\n\nIngredients.\n2 sugar\n3 the sugar\n\nMethod.\n';
  for(const method of ['Put sugar','Add the sugar.','Serve with sugar.']){
    assert.deepEqual(ingredientReferenceRanges(analyzeDocument(prefix+method)),[]);
  }
});
test('a resolved multi-line ingredient keeps its exact source span',()=>{
  const source='Cream.\n\nIngredients.\n2 brown sugar\n\nMethod.\nPut brown\n sugar into mixing bowl.';
  const ranges=ingredientReferenceRanges(analyzeDocument(source));
  assert.deepEqual(ranges.map(r=>source.slice(r.start,r.end)),['brown\n sugar']);
});

const {occurrenceRanges}=require('../src/semantic/occurrences.ts');
test('whole ingredient occurrences are local to their recipe, including wrapped names',()=>{
  const source='Cream.\n\nIngredients.\n2 molten caramel\n3 caramel\n\nMethod.\nPut molten caramel into mixing bowl. Add molten\n caramel. Add caramel.\nServe with Velvet Sauce.\n\nVelvet Sauce.\n\nIngredients.\n4 molten caramel\n\nMethod.\nPut molten caramel into mixing bowl.';
  const model=analyzeDocument(source);
  const first=source.indexOf('molten caramel');
  for(const offset of [first,first+7,source.indexOf('Put molten')+5,source.indexOf('Add molten')+12]){
    const ranges=occurrenceRanges(model,offset);
    assert.deepEqual(ranges.map(r=>source.slice(r.start,r.end)),['molten caramel','molten caramel','molten\n caramel']);
    assert.equal(ranges[0].start,first);
  }
  const other=source.lastIndexOf('molten caramel');
  const ranges=occurrenceRanges(model,other);
  assert.equal(ranges.length,2);
  assert.ok(ranges.every(r=>r.start>source.indexOf('\nVelvet Sauce.')));
  const recipeRanges=occurrenceRanges(model,source.indexOf('Serve with Velvet')+12);
  assert.equal(recipeRanges.length,2);
  assert.ok(recipeRanges.every(r=>source.slice(r.start,r.end).replace(/\.$/,'')==='Velvet Sauce'));
});
test('occurrences suppress ambiguous and missing ingredient operands',()=>{
  const source='Cream.\n\nIngredients.\n2 sugar\n3 the sugar\n\nMethod.\nAdd the sugar. Put honey into mixing bowl.';
  const model=analyzeDocument(source);
  assert.deepEqual(occurrenceRanges(model,source.indexOf('Add the sugar')+8),[]);
  assert.deepEqual(occurrenceRanges(model,source.indexOf('honey')),[]);
});
test('paired loops highlight only the matching opening and closing verbs',()=>{
  const source='Cream.\n\nIngredients.\n2 sugar\n3 eggs\n\nMethod.\nFreeze sugar. Freeze eggs. Beat eggs until frozen. Beat sugar until frozen.';
  const model=analyzeDocument(source);
  const ranges=occurrenceRanges(model,source.indexOf('Freeze sugar'));
  assert.deepEqual(ranges.map(r=>source.slice(r.start,r.end)),['Freeze','frozen']);
  assert.equal(ranges[1].start,source.lastIndexOf('frozen'));
  assert.deepEqual(occurrenceRanges(model,source.lastIndexOf('frozen')),ranges);
});
test('measurement unit is not part of a declared ingredient name',()=>{
  const source='Cream.\n\nIngredients.\n2 pinches cinnamon\n\nMethod.\nPut cinnamon into mixing bowl. Add cinnamon.';
  const model=analyzeDocument(source);
  assert.deepEqual(occurrenceRanges(model,source.indexOf('cinnamon')).map(r=>source.slice(r.start,r.end)),['cinnamon','cinnamon','cinnamon']);
  assert.deepEqual(occurrenceRanges(model,source.indexOf('pinches')),[]);
});
