// SPDX-License-Identifier: GPL-3.0-only
import type { ChefRuntime, RuntimeLocation, RuntimeFrameSnapshot } from './engine.ts';
import type { DebugBreakpoint } from './debug-source.ts';

export type DebugState='configuring'|'running'|'paused'|'waiting-input'|'exception'|'terminated'|'disposed';
export type DebugAction='continue'|'stepIn'|'next'|'stepOut';
export type DebugEvent=
  | {kind:'stopped';reason:'entry'|'step'|'breakpoint'|'pause'|'exception';location:RuntimeLocation;message?:string}
  | {kind:'continued'}
  | {kind:'output';text:string}
  | {kind:'terminated';reason:'completed'|'cancelled'|'failed'};
export interface DebugHost {
  readonly emit:(event:DebugEvent)=>void;
  readonly yieldControl:()=>Promise<void>;
  readonly requestInput:(ingredient:string)=>Promise<string|undefined>;
  readonly cancelInput:()=>void;
}
const key=(location:Pick<RuntimeLocation,'recipeIndex'|'instruction'>)=>location.recipeIndex+':'+location.instruction;

/** Single-owner cooperative controller; no protocol or editor dependency.
 * The host must settle its input promise when cancelInput is called.
 */
export class DebugController {
  private readonly runtime:ChefRuntime;
  private readonly host:DebugHost;
  private readonly batch:number;
  private phase:DebugState='configuring';
  private breakpoints=new Set<string>();
  private pauseRequested=false;
  private written=0;
  private generation=0;
  private pumping=false;
  private errorMessage:string|undefined;
  constructor(runtime:ChefRuntime,host:DebugHost,batch=128) {
    if(!Number.isSafeInteger(batch)||batch<1||batch>1024)throw new RangeError('Invalid debug batch');
    this.runtime=runtime;this.host=host;this.batch=batch;
  }
  state():DebugState {return this.phase;}
  replaceBreakpoints(points:readonly DebugBreakpoint[]):void {
    this.breakpoints=new Set(points.filter(p=>p.verified&&p.recipeIndex!==undefined&&p.instruction!==undefined)
      .map(p=>p.recipeIndex+':'+p.instruction));
  }
  frames():readonly RuntimeFrameSnapshot[] {
    if(this.phase!=='paused'&&this.phase!=='exception')throw new Error('Debugger is not stopped.');
    return this.runtime.frameSnapshots();
  }
  private flush():void {
    const output=this.runtime.status().output;
    if(output.length>this.written) {
      const text=output.slice(this.written);this.written=output.length;
      this.host.emit({kind:'output',text});
    }
  }
  private stop(reason:'entry'|'step'|'breakpoint'|'pause'|'exception',message?:string):void {
    this.phase=reason==='exception'?'exception':'paused';
    this.pauseRequested=false;
    this.host.emit({kind:'stopped',reason,location:this.runtime.location(),message});
  }
  private finish(reason:'completed'|'cancelled'|'failed'):void {
    if(this.phase==='terminated'||this.phase==='disposed')return;
    const waiting=this.phase==='waiting-input';
    this.phase='terminated';this.generation++;this.pauseRequested=false;
    if(waiting)this.host.cancelInput();
    this.flush();this.host.emit({kind:'terminated',reason});
  }
  start(stopOnEntry=false):Promise<void> {
    if(this.phase!=='configuring')throw new Error('Debugger already started.');
    if(stopOnEntry){this.stop('entry');return Promise.resolve();}
    return this.run('continue',false);
  }
  resume(action:DebugAction):Promise<void> {
    if(this.phase==='exception'){this.finish('failed');return Promise.resolve();}
    if(this.phase!=='paused'||this.pumping)throw new Error('Debugger is not ready to resume.');
    return this.run(action,true);
  }
  pause():boolean {
    // Input has its own visible prompt. Do not discard or duplicate input on Pause.
    if(this.phase!=='running')return false;
    this.pauseRequested=true;return true;
  }
  terminate():void {this.finish(this.errorMessage?'failed':'cancelled');}
  dispose():void {
    if(this.phase==='disposed')return;
    this.terminate();this.phase='disposed';
  }
  private async run(action:DebugAction,skipInitialBreakpoint:boolean):Promise<void> {
    const generation=++this.generation;
    const depth=this.runtime.location().depth;
    let executed=false;
    let suppress=skipInitialBreakpoint;
    this.phase='running';this.pumping=true;
    const live=()=>this.generation===generation;
    try {
      this.host.emit({kind:'continued'});
      while(live()) {
        for(let n=0;n<this.batch&&live();n++) {
          const location=this.runtime.location();
          if(this.pauseRequested){this.flush();if(live())this.stop('pause');return;}
          if(!suppress&&this.breakpoints.has(key(location))){
            this.flush();if(live())this.stop('breakpoint');return;
          }
          if(executed&&(action==='stepIn'||action==='next'&&location.depth<=depth||
              action==='stepOut'&&location.depth<depth)){
            this.flush();if(live())this.stop('step');return;
          }
          this.runtime.step();
          const state=this.runtime.status();
          if(state.done){this.finish('completed');return;}
          if(state.awaitingInput!==null) {
            this.phase='waiting-input';this.flush();
            if(!live())return;
            const input=await this.host.requestInput(state.awaitingInput);
            if(!live())return;
            if(input===undefined){this.finish('cancelled');return;}
            this.runtime.supplyInput(input);
            this.phase='running';
            // Take has not executed yet; avoid re-hitting its breakpoint after input.
            suppress=true;
          }else{
            executed=true;suppress=false;
          }
        }
        this.flush();
        if(live())await this.host.yieldControl();
      }
    }catch(error) {
      if(live()){
        this.flush();
        if(live()){
          this.errorMessage=error instanceof Error?error.message:String(error);
          this.stop('exception',this.errorMessage);
        }
      }
    }finally{this.pumping=false;}
  }
}
