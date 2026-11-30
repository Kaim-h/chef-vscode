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
