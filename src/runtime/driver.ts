// SPDX-License-Identifier: GPL-3.0-only
import type { ChefRuntime } from './engine.ts';

export interface ExecutionHost {
  readonly cancelled: ()=>boolean;
  readonly yieldControl: ()=>Promise<void>;
  readonly requestInput: (ingredient:string)=>Promise<string | undefined>;
  readonly write: (text:string)=>void;
}
export type ExecutionOutcome = 'completed' | 'cancelled';

/** Host-neutral driver: bounded batches, no busy waiting, and incremental output.
 * Undefined input means cancel; EOF is a distinct engine-level operation.
 */
export async function driveRuntime(runtime:ChefRuntime, host:ExecutionHost, batch=128):Promise<ExecutionOutcome> {
  if(!Number.isSafeInteger(batch)||batch<1||batch>1024) throw new RangeError('Invalid execution batch');
  let written=0;
  const flush=()=>{
    const output=runtime.status().output;
    if(output.length>written) {
      host.write(output.slice(written));
      written=output.length;
    }
  };
  try {
    while(true) {
      if(host.cancelled()) return 'cancelled';
      for(let n=0;n<batch;n++) {
        if(host.cancelled()) return 'cancelled';
        if(!runtime.step()) break;
      }
      flush();
      const state=runtime.status();
      if(state.done) return 'completed';
      if(state.awaitingInput!==null) {
        if(host.cancelled()) return 'cancelled';
        const input=await host.requestInput(state.awaitingInput);
        if(host.cancelled()||input===undefined) return 'cancelled';
        runtime.supplyInput(input);
      }
      await host.yieldControl();
    }
  } finally {
    flush();
  }
}
