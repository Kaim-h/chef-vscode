// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import { compileRecipe } from '../runtime/compile.ts';
import { ChefRuntime } from '../runtime/engine.ts';
import { DebugSource } from '../runtime/debug-source.ts';
import { DebugController } from '../runtime/debug-controller.ts';
import type { DebugAction, DebugEvent } from '../runtime/debug-controller.ts';
import { DebugInspection } from '../runtime/debug-inspection.ts';
import type { ExecutionLease } from './execution-lease.ts';

interface Request extends vscode.DebugProtocolMessage {
  seq:number;
  type:'request';
  command:string;
  arguments?: Record<string,unknown>;
}
type Args=Record<string,unknown>;
const object=(value:unknown):Args=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Args:{};
const number=(value:unknown,fallback=0):number=>typeof value==='number'?value:fallback;
const thread=1;
const name='Chef recipe';

class InlineChefAdapter implements vscode.DebugAdapter {
  private readonly events=new vscode.EventEmitter<vscode.DebugProtocolMessage>();
  readonly onDidSendMessage=this.events.event;
  private seq=1;
  private controller:DebugController|undefined;
  private source:DebugSource|undefined;
  private readonly inspection=new DebugInspection();
  private readonly lease:ExecutionLease;
  private readonly document:vscode.TextDocument;
  private readonly snapshot:string;
  private readonly version:number;
  private release:(()=>void)|undefined;
  private input:vscode.CancellationTokenSource|undefined;
  private disposed=false;
  private initialized=false;
  private configured=false;
  private launched=false;
  private stopOnEntry=false;
  private linesStartAt1=true;
  private columnsStartAt1=true;
  constructor(document:vscode.TextDocument,lease:ExecutionLease) {
    this.document=document;this.snapshot=document.getText();this.version=document.version;this.lease=lease;
  }
  private send(message:Record<string,unknown>):void {
    if(!this.disposed)this.events.fire({seq:this.seq++,...message} as vscode.DebugProtocolMessage);
  }
  private event(event:string,body?:unknown):void {this.send({type:'event',event,body});}
  private reply(request:Request,body?:unknown,message?:string):void {
    this.send({type:'response',request_seq:request.seq,command:request.command,success:message===undefined,body,message});
  }
  private sourcePath():string {
    return this.document.uri.scheme==='file'?this.document.uri.fsPath:this.document.uri.toString();
  }
  private sourceView():Args {
    const path=this.sourcePath();
    const label=this.document.uri.path.split('/').at(-1)||name;
    if(this.document.isClosed||this.document.version!==this.version||this.document.uri.scheme==='untitled')
      return {name:label+' (snapshot)',sourceReference:1};
    return {name:label,path,sourceReference:0};
  }
  private onEvent(event:DebugEvent):void {
    switch(event.kind){
      case 'continued':
        this.inspection.clear();this.event('continued',{threadId:thread,allThreadsContinued:true});break;
      case 'stopped':
        if(this.controller&&this.source)this.inspection.capture(this.controller,this.source);
        if(event.message)this.event('output',{category:'stderr',output:event.message+'\n'});
        this.event('stopped',{threadId:thread,allThreadsStopped:true,reason:event.reason,
          description:event.message,text:event.message});break;
      case 'output':this.event('output',{category:'stdout',output:event.text});break;
      case 'terminated':
        this.inspection.clear();this.release?.();this.release=undefined;
        this.event('terminated');break;
    }
  }
  private async requestInput(ingredient:string):Promise<string|undefined> {
    const token=new vscode.CancellationTokenSource();this.input=token;
    try {
      return await vscode.window.showInputBox({title:'Chef: Take from refrigerator',
        prompt:'Enter signed integers for '+ingredient+' (Escape ends debugging)',
        ignoreFocusOut:true,validateInput:value=>value.length>65536?'Input is too long.':
          /^[+-]?\d+(?:\s+[+-]?\d+)*$/.test(value.trim())?undefined:'Enter one or more whitespace-separated integers.'
      },token.token);
    }finally{if(this.input===token)this.input=undefined;token.dispose();}
  }
  private prepare(args:Args):void {
    if(this.launched)throw new Error('Session already launched.');
    if(!vscode.workspace.isTrusted)throw new Error('Chef debugging requires a trusted workspace.');
    if(args.noDebug===true)throw new Error('Use Chef: Run Recipe for execution without debugging.');
    if(args.program!==undefined||args.runtimeExecutable!==undefined||args.args!==undefined)
      throw new Error('Chef debugs the active document snapshot only.');
    const release=this.lease.acquire();
    if(!release)throw new Error('A Chef session is already active.');
    this.release=release;
    try{
      const compiled=compileRecipe(this.snapshot);
      if(!compiled.ok)throw new Error(compiled.issues[0]?.message??'Cannot compile recipe.');
      this.source=new DebugSource(this.snapshot,compiled.program);
      this.controller=new DebugController(new ChefRuntime(compiled.program),{
        emit:event=>this.onEvent(event),
        yieldControl:()=>new Promise<void>(resolve=>setTimeout(resolve,0)),
        requestInput:ingredient=>this.requestInput(ingredient),
        cancelInput:()=>this.input?.cancel()
      });
      this.stopOnEntry=args.stopOnEntry===true;this.launched=true;
    }catch(error){this.release?.();this.release=undefined;throw error;}
  }
  private launchIfReady():void {
    if(this.launched&&this.configured&&this.controller?.state()==='configuring')
      void this.controller.start(this.stopOnEntry).catch(e=>this.failSession(e));
  }
  private failSession(error:unknown):void {
    this.event('output',{category:'stderr',output:String(error)+'\n'});
    this.controller?.terminate();this.release?.();this.release=undefined;
  }
  handleMessage(message:vscode.DebugProtocolMessage):void {
    if(this.disposed)return;
    const envelope=object(message);
    if(envelope.type!=='request'||typeof envelope.command!=='string'||
      typeof envelope.seq!=='number'||!Number.isSafeInteger(envelope.seq))return;
    const request=message as Request,args=object(request.arguments);
    try{
      switch(request.command){
        case 'initialize':
          if(this.initialized)throw new Error('Already initialized.');
          this.initialized=true;this.linesStartAt1=args.linesStartAt1!==false;this.columnsStartAt1=args.columnsStartAt1!==false;
          if(args.pathFormat!==undefined&&args.pathFormat!=='path')throw new Error('Unsupported path format.');
          this.reply(request,{supportsConfigurationDoneRequest:true,supportsTerminateRequest:true,
            supportsExceptionInfoRequest:false,exceptionBreakpointFilters:[]});
          return;
        case 'launch':
          if(!this.initialized)throw new Error('Initialize first.');
          this.prepare(args);this.reply(request);this.event('initialized');this.launchIfReady();return;
        case 'configurationDone':
          if(!this.launched)throw new Error('Launch first.');
          this.configured=true;this.reply(request);this.launchIfReady();return;
        case 'setExceptionBreakpoints':
          this.reply(request,{breakpoints:[]});return;
        case 'setBreakpoints':{
          if(!this.source||!this.controller)throw new Error('Launch first.');
          const target=object(args.source);
          const same=target.path===this.sourcePath()||target.path===this.document.uri.toString()||
            target.sourceReference===1;
          const stale=this.document.isClosed||this.document.version!==this.version;
          const points=Array.isArray(args.breakpoints)?args.breakpoints:[];
          const resolved=points.map(p=>{
            const item=object(p);
            const line=number(item.line,-1)+(this.linesStartAt1?0:1);
            const column=typeof item.column==='number'?item.column+(this.columnsStartAt1?0:1):undefined;
            if(!same||stale&&target.sourceReference!==1||item.condition!==undefined||
              item.hitCondition!==undefined||item.logMessage!==undefined)
              return {verified:false,line,column,message:'Unsupported breakpoint or source snapshot has changed.'};
            return this.source!.resolve({line,column});
          });
          if(same)this.controller.replaceBreakpoints(resolved);
          this.reply(request,{breakpoints:resolved.map(p=>({verified:p.verified,
            line:p.line-(this.linesStartAt1?0:1),
            column:p.column===undefined?undefined:p.column-(this.columnsStartAt1?0:1),message:p.message}))});return;
        }
        case 'threads':
          this.reply(request,{threads:this.controller&&this.controller.state()!=='terminated'?
            [{id:thread,name}]:[]});return;
        case 'stackTrace':{
          const trace=this.inspection.stackTrace(number(args.startFrame),number(args.levels));
          const lineOffset=this.linesStartAt1?0:1,colOffset=this.columnsStartAt1?0:1;
          this.reply(request,{totalFrames:trace.totalFrames,stackFrames:trace.stackFrames.map(f=>({...f,
            source:this.sourceView(),line:f.line-lineOffset,column:f.column-colOffset,
            endLine:f.endLine-lineOffset,endColumn:f.endColumn-colOffset}))});return;
        }
        case 'scopes':
          this.reply(request,{scopes:this.inspection.scopes(number(args.frameId))});return;
        case 'variables':{
          const filter=args.filter;
          if(filter!==undefined&&filter!=='named'&&filter!=='indexed')throw new Error('Invalid variable filter.');
          this.reply(request,{variables:this.inspection.variables(number(args.variablesReference),filter,
            number(args.start),number(args.count))});return;
        }
        case 'source':
          if(args.sourceReference!==1&&object(args.source).sourceReference!==1)throw new Error('Unknown source.');
          this.reply(request,{content:this.snapshot,mimeType:'text/plain'});return;
        case 'continue':case 'next':case 'stepIn':case 'stepOut':{
          if(!this.controller||!['paused','exception'].includes(this.controller.state()))throw new Error('Debugger is not stopped.');
          this.reply(request,request.command==='continue'?{allThreadsContinued:true}:undefined);
          void this.controller.resume(request.command as DebugAction).catch(e=>this.failSession(e));return;
        }
        case 'pause':
          if(!this.controller?.pause())throw new Error('Cannot pause in the current state.');
          this.reply(request);return;
        case 'disconnect':case 'terminate':
          this.reply(request);this.controller?.terminate();this.release?.();this.release=undefined;return;
        default:throw new Error('Unsupported debug request: '+request.command);
      }
    }catch(error){
      this.reply(request,undefined,error instanceof Error?error.message:String(error));
    }
  }
  dispose():void {
    if(this.disposed)return;
    this.disposed=true;this.controller?.dispose();this.input?.cancel();
    this.inspection.clear();this.release?.();this.release=undefined;this.events.dispose();
  }
}

export function registerDebugging(lease:ExecutionLease):vscode.Disposable[] {
  const provider=vscode.debug.registerDebugConfigurationProvider('chef',{
    resolveDebugConfiguration(_folder,configuration){
      if(!vscode.workspace.isTrusted){void vscode.window.showWarningMessage('Chef debugging requires a trusted workspace.');return undefined;}
      const doc=vscode.window.activeTextEditor?.document;
      if(!doc||doc.languageId!=='chef'){void vscode.window.showWarningMessage('Open a Chef recipe first.');return undefined;}
      return {...configuration,type:'chef',request:'launch',name:configuration.name||'Debug Chef recipe'};
    }
  });
  const factory=vscode.debug.registerDebugAdapterDescriptorFactory('chef',{
    createDebugAdapterDescriptor(){
      const doc=vscode.window.activeTextEditor?.document;
      if(!vscode.workspace.isTrusted||!doc||doc.languageId!=='chef')throw new Error('Open a Chef recipe in a trusted workspace.');
      return new vscode.DebugAdapterInlineImplementation(new InlineChefAdapter(doc,lease));
    }
  });
  const command=vscode.commands.registerCommand('chef.debugRecipe',async()=>{
    if(!vscode.workspace.isTrusted||vscode.window.activeTextEditor?.document.languageId!=='chef')return false;
    return vscode.debug.startDebugging(undefined,{type:'chef',request:'launch',name:'Debug Chef recipe',stopOnEntry:true},{suppressSaveBeforeStart:true});
  });
  return [provider,factory,command];
}
