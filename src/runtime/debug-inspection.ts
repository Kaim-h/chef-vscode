// SPDX-License-Identifier: GPL-3.0-only
import type { DebugController } from './debug-controller.ts';
import type { RuntimeFrameSnapshot, Value } from './engine.ts';
import type { DebugSource } from './debug-source.ts';

export interface DebugStackFrame {
  readonly id:number;
  readonly name:string;
  readonly line:number;
  readonly column:number;
  readonly endLine:number;
  readonly endColumn:number;
}
export interface DebugScope {
  readonly name:string;
  readonly variablesReference:number;
  readonly expensive:boolean;
  readonly namedVariables:number;
}
export interface DebugVariable {
  readonly name:string;
  readonly value:string;
  readonly type?:string;
  readonly variablesReference:number;
  readonly indexedVariables?:number;
  readonly namedVariables?:number;
}
type Kind='named'|'indexed';
interface Collection {
  readonly kind:Kind;
  readonly count:number;
  readonly item:(index:number)=>DebugVariable;
}
interface FrameEntry {
  readonly snapshot:RuntimeFrameSnapshot;
  readonly view:DebugStackFrame;
  scopes?:readonly DebugScope[];
}
const maxPage=1000;
function page(length:number,start=0,count=0):[number,number] {
  if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(count)||count<0)
    throw new RangeError('Invalid inspection page.');
  const from=Math.min(length,start);
  return [from,Math.min(length,from+Math.min(count||maxPage,maxPage))];
}
const scalar=(name:string,value:string,type?:string):DebugVariable=>({name,value,type,variablesReference:0});

/** One detached snapshot per stop; monotonic handles are never reused.
 * The adapter must clear on every continued/terminated event and capture on stopped.
 * No live runtime objects, BigInts or mutation callbacks cross the presentation boundary.
 */
export class DebugInspection {
  private nextHandle=1;
  private active=false;
  private entries:FrameEntry[]=[];
  private framesById=new Map<number,FrameEntry>();
  private collections=new Map<number,Collection>();
  clear():void {
    this.active=false;this.entries=[];this.framesById.clear();this.collections.clear();
  }
  capture(controller:DebugController,source:DebugSource):void {
    this.clear();
    const snapshots=controller.frames();
    for(const snapshot of snapshots){
      const start=source.position(snapshot.range.start),end=source.position(snapshot.range.end);
      const view={id:this.nextHandle++,name:snapshot.recipe,line:start.line,column:start.column,
        endLine:end.line,endColumn:end.column};
      const entry={snapshot,view};
      this.entries.push(entry);this.framesById.set(view.id,entry);
    }
    this.active=true;
  }
  private requireActive():void {
    if(!this.active)throw new Error('Debugger inspection is not available.');
  }
  stackTrace(start=0,levels=0):{stackFrames:readonly DebugStackFrame[];totalFrames:number} {
    this.requireActive();
    const [from,to]=page(this.entries.length,start,levels);
    return {stackFrames:this.entries.slice(from,to).map(e=>({...e.view})),totalFrames:this.entries.length};
  }
  private collection(kind:Kind,count:number,make:(index:number)=>DebugVariable):number {
    const id=this.nextHandle++;
    // Cache only expanded entries. Repeated requests reuse child handles.
    const cache=new Map<number,DebugVariable>();
    this.collections.set(id,{kind,count,item:index=>{
      let value=cache.get(index);
      if(!value){value=make(index);cache.set(index,value);}
      return {...value};
    }});
    return id;
  }
  scopes(frameId:number):readonly DebugScope[] {
    this.requireActive();
    const frame=this.framesById.get(frameId);
    if(!frame)throw new Error('Unknown or stale frame.');
    if(!frame.scopes){
      const ingredients=[...frame.snapshot.ingredients];
      const ingredientReference=this.collection('named',ingredients.length,index=>{
        const [name,ingredient]=ingredients[index];
        return scalar(name,ingredient.value===null?'undefined':ingredient.value.toString(),ingredient.measure);
      });
      const utensils=(name:string,map:ReadonlyMap<number,readonly Value[]>):DebugScope=>{
        const stacks=[...map].sort(([a],[b])=>a-b);
        const reference=this.collection('named',stacks.length,index=>{
          const [ordinal,cells]=stacks[index];
          const child=cells.length?this.collection('indexed',cells.length,i=>{
            const cell=cells[cells.length-1-i];
            return scalar('['+i+']',cell.number.toString(),cell.measure);
          }):0;
          return {name:name+' '+ordinal,value:cells.length+' item'+(cells.length===1?'':'s'),
            variablesReference:child,indexedVariables:cells.length};
        });
        return {name:name==='Mixing bowl'?'Mixing bowls':'Baking dishes',
          variablesReference:reference,expensive:false,namedVariables:stacks.length};
      };
      frame.scopes=[{name:'Ingredients',variablesReference:ingredientReference,expensive:false,namedVariables:ingredients.length},
        utensils('Mixing bowl',frame.snapshot.bowls),utensils('Baking dish',frame.snapshot.dishes)];
    }
    return frame.scopes.map(s=>({...s}));
  }
  variables(reference:number,filter?:Kind,start=0,count=0):readonly DebugVariable[] {
    this.requireActive();
    const collection=this.collections.get(reference);
    if(!collection)throw new Error('Unknown or stale variable reference.');
    if(filter!==undefined&&filter!=='named'&&filter!=='indexed')throw new Error('Invalid variable filter.');
    const [from,to]=page(collection.count,start,count);
    if(filter!==undefined&&filter!==collection.kind)return [];
    const result:DebugVariable[]=[];
    for(let i=from;i<to;i++)result.push(collection.item(i));
    return result;
  }
}
