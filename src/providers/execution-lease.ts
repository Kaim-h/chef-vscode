// SPDX-License-Identifier: GPL-3.0-only
/** One execution owner across the normal runner and all Chef debug sessions. */
export class ExecutionLease {
  private owner:symbol|undefined;
  acquire(): (()=>void)|undefined {
    if(this.owner)return undefined;
    const token=Symbol('Chef execution');
    this.owner=token;
    return ()=>{if(this.owner===token)this.owner=undefined;};
  }
}
