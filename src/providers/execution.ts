// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import { compileRecipe } from '../runtime/compile.ts';
import { ChefRuntime, ChefRuntimeError } from '../runtime/engine.ts';
import { driveRuntime } from '../runtime/driver.ts';
import type { ExecutionLease } from './execution-lease.ts';

type RunResult = {status:'completed'|'cancelled'|'rejected'|'failed'|'busy'; output:string; message?:string};

/** Explicit, in-process execution of the current source snapshot only.
 * Never invokes a shell, reads external files or runs on document events.
 */
export function registerExecution(lease:ExecutionLease):vscode.Disposable[] {
  const output=vscode.window.createOutputChannel('Chef');
  let active:vscode.CancellationTokenSource | undefined;
  let disposed=false;
  const run=vscode.commands.registerCommand('chef.runRecipe',async ():Promise<RunResult>=>{
    if(active) return {status:'busy',output:'',message:'A recipe is already running.'};
    const editor=vscode.window.activeTextEditor;
    if(disposed||!editor||editor.document.languageId!=='chef')
      return {status:'rejected',output:'',message:'Open a Chef recipe first.'};
    if(!vscode.workspace.isTrusted) {
      void vscode.window.showWarningMessage('Chef execution requires a trusted workspace.');
      return {status:'rejected',output:'',message:'Workspace is not trusted.'};
    }
    const doc=editor.document;
    const source=doc.getText();
    const version=doc.version;
    const release=lease.acquire();
    if(!release)return {status:'busy',output:'',message:'A Chef session is already active.'};
    const cancellation=new vscode.CancellationTokenSource();
    active=cancellation;
    let stdout='';
    let runtime:ChefRuntime|undefined;
    const location=(range:{start:number;end:number})=>{
      if(doc.isClosed||doc.version!==version) return 'source snapshot offset '+range.start+' (document changed)';
      const p=doc.positionAt(range.start);
      return 'line '+(p.line+1)+', column '+(p.character+1);
    };
    try {
      output.clear();
      output.show(true);
      output.appendLine('[Chef] Running current document snapshot.');
      const result=compileRecipe(source);
      if(!result.ok) {
        for(const issue of result.issues.slice(0,100))
          output.appendLine('[Chef] '+location(issue.range)+': '+issue.message);
        if(result.issues.length>100) output.appendLine('[Chef] Additional issues omitted.');
        return {status:'rejected',output:'',message:result.issues[0]?.message};
      }
      runtime=new ChefRuntime(result.program);
      const status=await driveRuntime(runtime,{
        cancelled:()=>cancellation.token.isCancellationRequested||disposed,
        yieldControl:()=>new Promise<void>(resolve=>setTimeout(resolve,0)),
        requestInput:async ingredient=>vscode.window.showInputBox({
          title:'Chef: Take from refrigerator',
          prompt:'Enter signed integer input for '+ingredient+' (Escape cancels the run)',
          ignoreFocusOut:true,
          validateInput:value=>value.length>65536?'Input is too long.':
            /^[+-]?\d+(?:\s+[+-]?\d+)*$/.test(value.trim())?undefined:'Enter one or more whitespace-separated integers.'
        },cancellation.token),
        write:text=>{stdout+=text;if(!disposed)output.append(text);}
      });
      if(!disposed)output.appendLine('\n[Chef] '+(status==='completed'?'Finished.':'Cancelled.'));
      return {status,output:stdout};
    } catch(error) {
      const message=error instanceof ChefRuntimeError
        ? error.recipe+' — '+location(error.range)+': '+error.message
        : error instanceof Error?error.message:String(error);
      if(!disposed)output.appendLine('\n[Chef] '+message);
      return {status:'failed',output:stdout,message};
    } finally {
      active=undefined;
      release();
      cancellation.dispose();
    }
  });
  const cancel=vscode.commands.registerCommand('chef.cancelRecipe',()=>{
    if(!active) return false;
    active.cancel();
    return true;
  });
  return [run,cancel,{dispose(){disposed=true;active?.cancel();output.dispose();}}];
}
