// SPDX-License-Identifier: GPL-3.0-only
import { scanLines } from '../parser/source.ts';
import type { SourceRange } from '../parser/source.ts';
import type { ExecutableProgram } from './compile.ts';

export interface DebugPosition { readonly line:number; readonly column:number }
export interface BreakpointRequest { readonly line:number; readonly column?:number }
export interface DebugBreakpoint {
  readonly verified:boolean;
  readonly line:number;
  readonly column?:number;
  readonly recipeIndex?:number;
  readonly instruction?:number;
  readonly message?:string;
}
interface Site { recipeIndex:number; instruction:number; range:SourceRange; start:DebugPosition; end:DebugPosition }

/** Immutable source mapping; one-based UTF-16 positions, matching default DAP conventions. */
export class DebugSource {
  private readonly lines:ReturnType<typeof scanLines>;
  private readonly sites:Site[]=[];
  readonly source:string;
  constructor(source:string,program:ExecutableProgram) {
    this.source=source;
    this.lines=scanLines(source);
    for(const [recipeIndex,recipe] of program.recipes.entries()) {
      for(const [instruction,op] of recipe.instructions.entries()) {
        this.sites.push({recipeIndex,instruction,range:op.range,start:this.position(op.range.start),
          end:this.position(Math.max(op.range.start,op.range.end-1))});
      }
    }
    this.sites.sort((a,b)=>a.range.start-b.range.start);
  }
  position(offset:number):DebugPosition {
    if(!Number.isSafeInteger(offset)||offset<0||offset>this.source.length) throw new RangeError('Invalid source offset');
    let lo=0,hi=this.lines.length;
    while(lo+1<hi) {
      const mid=(lo+hi)>>>1;
      if(this.lines[mid].range.start<=offset)lo=mid;else hi=mid;
    }
    const range=this.lines[lo].range;
    return {line:lo+1,column:Math.min(offset,range.end)-range.start+1};
  }
  resolve(request:BreakpointRequest):DebugBreakpoint {
    const {line,column}=request;
    const reject=(message:string):DebugBreakpoint=>({verified:false,line,column,message});
    if(!Number.isSafeInteger(line)||line<1||line>this.lines.length||
       (column!==undefined&&(!Number.isSafeInteger(column)||column<1||column>this.lines[line-1].text.length+1)))
      return reject('Invalid source position.');
    const physical=this.lines[line-1];
    if(!physical.text.trim())return reject('No executable instruction on this line.');
    const candidates=this.sites.filter(s=>s.start.line<=line&&s.end.line>=line);
    let site:Site|undefined;
    if(column===undefined) site=candidates[0];
    else {
      const offset=physical.range.start+column-1;
      site=candidates.find(s=>s.range.start<=offset&&offset<s.range.end);
      if(!site)site=candidates.find(s=>s.start.line===line&&s.range.start>=offset&&
        !this.source.slice(offset,s.range.start).trim());
    }
    if(!site)return reject('No executable instruction at this position.');
    return {verified:true,line:site.start.line,column:site.start.column,
      recipeIndex:site.recipeIndex,instruction:site.instruction};
  }
}
