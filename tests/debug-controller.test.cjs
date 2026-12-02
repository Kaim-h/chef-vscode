// SPDX-License-Identifier: GPL-3.0-only
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ChefRuntime}=require('../src/runtime/engine.ts');
const {DebugController}=require('../src/runtime/debug-controller.ts');
const {compileRecipe}=require('../src/runtime/compile.ts');
const {DebugSource}=require('../src/runtime/debug-source.ts');
const source='Main.\n\nIngredients.\n2 g sugar\n\nMethod.\nPut sugar into mixing bowl. Serve with Glaze.\nPour contents of the mixing bowl into the baking dish.\n\nServes 1.\n\nGlaze.\n\nIngredients.\n3 g sugar\n\nMethod.\nPut sugar into mixing bowl. Refrigerate.\n';
function setup(s=source,overrides={},options={}){
  const result=compileRecipe(s);assert.equal(result.ok,true,JSON.stringify(result.issues));
  const runtime=new ChefRuntime(result.program,options),events=[];
  const map=new DebugSource(s,result.program);
  const controller=new DebugController(runtime,{
    emit:event=>events.push(event),yieldControl:async()=>{},
    requestInput:async()=>undefined,cancelInput:()=>{},...overrides
  },2);
  return {runtime,events,map,controller,last:()=>events.at(-1)};
}
test('entry, same-line step in, auxiliary step out and completion',async()=>{
  const {controller:c,last,events}=setup();
  await c.start(true);assert.equal(last().reason,'entry');
  await c.resume('stepIn');assert.equal(last().location.instruction,1);
  await c.resume('stepIn');assert.equal(last().location.depth,2);
  assert.equal(c.frames()[1].instruction,1);
  await c.resume('stepOut');assert.equal(last().location.depth,1);
  assert.equal(last().location.instruction,2);
  await c.resume('continue');assert.equal(last().reason,'completed');
  assert.equal(events.filter(e=>e.kind==='output').map(e=>e.text).join(''),'3 2 2 ');
  c.dispose();assert.equal(events.filter(e=>e.kind==='terminated').length,1);
});
test('step over respects nested breakpoints and replacement clears them',async()=>{
  const {controller:c,map,last}=setup();
  await c.start(true);await c.resume('stepIn');
  const point=map.resolve({line:16});
  assert.equal(point.verified,true);
  assert.equal(point.recipeIndex,1);
  assert.equal(point.instruction,0);
  c.replaceBreakpoints([point]);
  await c.resume('next');assert.equal(last().reason,'breakpoint');
  assert.equal(last().location.depth,2);
  c.replaceBreakpoints([]);
  await c.resume('stepOut');assert.equal(last().location.depth,1);
  await c.resume('continue');assert.equal(last().reason,'completed');
});
test('step over an auxiliary call without breakpoints returns to caller',async()=>{
  const {controller:c,last}=setup();
  await c.start(true);await c.resume('stepIn');await c.resume('next');
  assert.equal(last().reason,'step');assert.equal(last().location.depth,1);
  assert.equal(last().location.instruction,2);
});
test('loop breakpoint re-arms after one visit; pause is cooperative',async()=>{
  const s='Loop.\n\nIngredients.\n2 sugar\n\nMethod.\nWhisk the sugar.\nPut sugar into mixing bowl.\nWhisk the sugar until whisked.';
  const {controller:c,map,last}=setup(s);
  c.replaceBreakpoints([map.resolve({line:8})]);
  await c.start();assert.equal(last().reason,'breakpoint');
  await c.resume('continue');assert.equal(last().reason,'breakpoint');
  assert.equal(c.frames()[0].ingredients.get('sugar').value,1n);
  await c.resume('continue');assert.equal(last().reason,'completed');
  let other;
  other=setup(s,{yieldControl:async()=>{other.controller.pause();}});
  await other.controller.start();assert.equal(other.last().reason,'pause');
});
test('input suspension does not consume step; cancel invalidates pending input',async()=>{
  const s='Input.\n\nIngredients.\nsugar\n\nMethod.\nTake sugar from refrigerator.\nPut sugar into mixing bowl.';
  const a=setup(s,{requestInput:async()=> '7'});
  await a.controller.start(true);await a.controller.resume('stepIn');
  assert.equal(a.last().location.instruction,1);
  assert.equal(a.controller.frames()[0].ingredients.get('sugar').value,7n);
  let resolve,cancelled=0;
  const b=setup(s,{requestInput:()=>new Promise(r=>{resolve=r;}),cancelInput:()=>{cancelled++;resolve(undefined);}});
  const pending=b.controller.start();
  assert.equal(b.controller.state(),'waiting-input');
  assert.equal(b.controller.pause(),false);
  b.controller.terminate();await pending;
  assert.equal(cancelled,1);assert.equal(b.last().reason,'cancelled');
  assert.equal(b.events.filter(e=>e.kind==='terminated').length,1);
});
test('terminal runtime errors are inspectable but never retried',async()=>{
  const s='Broken.\n\nIngredients.\n2 sugar\n0 eggs\n\nMethod.\nPut sugar into mixing bowl.\nDivide eggs.';
  const {controller:c,last,events}=setup(s);
  await c.start();assert.equal(last().reason,'exception');
  assert.match(last().message,/Division by zero/);
  assert.equal(c.frames()[0].bowls.get(1)[0].number,2n);
  await c.resume('continue');assert.equal(last().reason,'failed');
  assert.equal(events.filter(e=>e.kind==='terminated').length,1);
  assert.throws(()=>c.frames(),/not stopped/);
});
