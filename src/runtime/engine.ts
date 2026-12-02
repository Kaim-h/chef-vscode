// SPDX-License-Identifier: GPL-3.0-only
import type { SourceRange } from '../parser/source.ts';
import type { ExecutableProgram, ExecutableRecipe, ExecutableInstruction, ExecutableIngredient } from './compile.ts';

export interface Value {
  readonly number: bigint;
  readonly measure: ExecutableIngredient['measure'];
}
interface Ingredient {
  value: bigint | null;
  measure: Value['measure'];
}
export interface RuntimeLimits {
  readonly steps: number;
  readonly work: number;
  readonly cells: number;
  readonly output: number;
  readonly bits: number;
  readonly depth: number;
  readonly input: number;
}
const defaults: RuntimeLimits = {steps:100000,work:1000000,cells:10000,output:65536,bits:4096,depth:64,input:65536};
export class ChefRuntimeError extends Error {
  readonly range: SourceRange;
  readonly recipe: string;
  constructor(message:string, recipe:string, range:SourceRange) {
    super(message);
    this.name='ChefRuntimeError';
    this.recipe=recipe;
    this.range=range;
  }
}
export interface RuntimeSnapshot {
  readonly recipe: string;
  readonly instruction: number;
  readonly done: boolean;
  readonly ingredients: ReadonlyMap<string,Readonly<Ingredient>>;
  readonly bowls: ReadonlyMap<number,readonly Value[]>;
  readonly dishes: ReadonlyMap<number,readonly Value[]>;
  readonly output: string;
  readonly depth: number;
  readonly awaitingInput: string | null;
}
/** Detached debugger views, top frame first. Caller location is its suspended call site. */
export interface RuntimeFrameSnapshot {
  readonly recipe: string;
  readonly recipeIndex: number;
  readonly instruction: number;
  readonly range: SourceRange;
  readonly depth: number;
  readonly ingredients: ReadonlyMap<string,Readonly<Ingredient>>;
  readonly bowls: ReadonlyMap<number,readonly Value[]>;
  readonly dishes: ReadonlyMap<number,readonly Value[]>;
}
export interface RuntimeLocation {
  readonly recipeIndex: number;
  readonly instruction: number;
  readonly depth: number;
  readonly range: SourceRange;
}
export interface RuntimeOptions {
  readonly limits?: Partial<RuntimeLimits>;
  readonly random?: ()=>number;
  readonly input?: string;
}
interface Frame {
  recipe: ExecutableRecipe;
  ip: number;
  callSite?: number;
  ingredients: Map<string,Ingredient>;
  bowls: Map<number,Value[]>;
  dishes: Map<number,Value[]>;
}
/** One explicit instruction per step. Input can suspend without consuming a step.
 * All frames share budgets and output; no host APIs or recursive JS calls.
 */
export class ChefRuntime {
  private readonly program: ExecutableProgram;
  private readonly frames: Frame[] = [];
  private get frame(): Frame { return this.frames[this.frames.length-1]; }
  private get recipe(): ExecutableRecipe { return this.frame.recipe; }
  private get ingredients() { return this.frame.ingredients; }
  private get bowls() { return this.frame.bowls; }
  private get dishes() { return this.frame.dishes; }
  private get ip() { return this.frame.ip; }
  private set ip(value:number) { this.frame.ip=value; }
  private readonly limits: RuntimeLimits;
  private readonly random: ()=>number;
  private inputQueue: string[] = [];
  private inputIndex=0;
  private inputSize=0;
  private inputClosed=false;
  private waiting: string | null=null;
  private active=false;
  private steps=0;
  private work=0;
  private cells=0;
  private output='';
  private done=false;
  private failure: unknown;
  private failed=false;
  constructor(program:ExecutableProgram, options:RuntimeOptions={}) {
    if (!program.recipes.length) throw new RangeError('No executable recipe');
    this.program=program;
    this.limits={...defaults,...options.limits};
    for (const n of Object.values(this.limits))
      if (!Number.isSafeInteger(n)||n<1) throw new RangeError('Invalid runtime limit');
    this.random=options.random??Math.random;
    this.frames.push({recipe:program.recipes[0],ip:0,ingredients:new Map(),bowls:new Map(),dishes:new Map()});
    this.initialize();
    if(options.input!==undefined) {this.supplyInput(options.input);this.closeInput();}
  }
  private initialize():void {
    this.charge(this.recipe.ingredients.length,this.recipe.range);
    for(const i of this.recipe.ingredients) {
      if(i.initial!==null) this.checkNumber(i.initial,this.recipe.range);
      this.ingredients.set(i.name,{value:i.initial,measure:i.measure});
    }
  }
  /** Supply complete whitespace-delimited integer tokens, not partial chunks. */
  supplyInput(text:string):void {
    if(this.active||this.done||this.failed||this.inputClosed) throw new Error('Input is closed.');
    if(text.length>this.limits.input-this.inputSize) this.fail('Input size limit exceeded.',this.recipe.instructions[this.ip]?.range??this.recipe.range);
    this.inputSize+=text.length;
    for(const token of text.trim().split(/\s+/)) if(token) this.inputQueue.push(token);
    this.waiting=null;
  }
  closeInput():void {
    if(this.active) throw new Error('Runtime is stepping.');
    this.inputClosed=true;this.waiting=null;
  }
  private enter(target:number,range:SourceRange):void {
    const recipe=this.program.recipes[target];
    if(!recipe) this.fail('Invalid auxiliary recipe target.',range);
    if(this.frames.length>=this.limits.depth) this.fail('Recipe call depth limit exceeded.',range);
    const copy=(map:Map<number,Value[]>):Map<number,Value[]>=>{
      this.charge(map.size,range);
      const result=new Map<number,Value[]>();
      for(const [key,stack] of map) {
        this.charge(stack.length,range);
        this.reserve(stack.length,range);
        result.set(key,stack.map(v=>({...v})));
      }
      return result;
    };
    const bowls=copy(this.bowls),dishes=copy(this.dishes);
    this.frame.callSite=this.ip;
    this.ip++;
    this.frames.push({recipe,ip:0,ingredients:new Map(),bowls,dishes});
    this.initialize();
  }
  private finish(count:bigint,range:SourceRange):void {
    this.emit(count,range);
    if(this.frames.length===1) {this.done=true;return;}
    const child=this.frame;
    const returned=child.bowls.get(1)??[];
    this.charge(child.bowls.size+child.dishes.size+returned.length,range);
    for(const map of [child.bowls,child.dishes])
      for(const stack of map.values()) this.cells-=stack.length;
    this.frames.pop();
    this.frame.callSite=undefined;
    this.reserve(returned.length,range);
    if(returned.length) {
      const parent=this.stack(this.bowls,1);
      for(const value of returned) parent.push({...value});
    }
  }
  private fail(message:string,range:SourceRange):never {
    throw new ChefRuntimeError(message,this.recipe.title,range);
  }
  private charge(n:number,range:SourceRange):void {
    if (n>this.limits.work-this.work) this.fail('Runtime work limit exceeded.',range);
    this.work+=n;
  }
  private checkNumber(n:bigint,range:SourceRange):bigint {
    if ((n<0n?-n:n).toString(2).length>this.limits.bits)
      this.fail('Numeric size limit exceeded.',range);
    return n;
  }
  private ingredient(i:ExecutableInstruction):Ingredient {
    const result=this.ingredients.get(i.ingredient??'');
    if (!result) this.fail('Missing ingredient: '+i.ingredient,i.range);
    return result;
  }
  private read(i:ExecutableInstruction):Value {
    const ingredient=this.ingredient(i);
    if (ingredient.value===null) this.fail('Undefined ingredient: '+i.ingredient,i.range);
    return {number:ingredient.value,measure:ingredient.measure};
  }
  private stack(map:Map<number,Value[]>,number:number):Value[] {
    let stack=map.get(number);
    if (!stack) {stack=[];map.set(number,stack);}
    return stack;
  }
  private reserve(n:number,range:SourceRange):void {
    if (n>this.limits.cells-this.cells) this.fail('Utensil cell limit exceeded.',range);
    this.cells+=n;
  }
  private top(bowl:Value[],range:SourceRange):Value {
    const value=bowl.at(-1);
    if (!value) this.fail('Mixing bowl is empty.',range);
    return value;
  }
  private emit(count:bigint,range:SourceRange):void {
    // Sparse maps avoid iterating billions of absent dishes.
    this.charge(this.dishes.size,range);
    const keys=[...this.dishes.keys()].filter(k=>BigInt(k)<=count).sort((a,b)=>a-b);
    for (const k of keys) {
      const dish=this.dishes.get(k)!;
      while (dish.length) {
        this.charge(1,range);
        const cell=dish[dish.length-1];
        let text:string;
        if (cell.measure==='liquid') {
          const n=cell.number;
          if (n<0n||n>0x10ffffn||(n>=0xd800n&&n<=0xdfffn))
            this.fail('Invalid Unicode scalar value.',range);
          text=String.fromCodePoint(Number(n));
        } else text=cell.number.toString()+' ';
        if (text.length>this.limits.output-this.output.length)
          this.fail('Output size limit exceeded.',range);
        this.output+=text;
        dish.pop();
        this.cells--;
      }
    }
  }
  private execute(i:ExecutableInstruction):void {
    const range=i.range;
    const bowl=()=>this.stack(this.bowls,i.bowl??1);
    switch(i.operation) {
      case 'take': {
        const token=this.inputQueue[this.inputIndex];
        if(token===undefined) this.fail('End of numeric input.',range);
        if(!/^[+-]?\d+$/.test(token)) this.fail('Invalid integer input.',range);
        this.charge(token.length,range);
        this.ingredient(i).value=this.checkNumber(BigInt(token),range);
        this.inputIndex++;
        break;
      }
      case 'loopStart':
        if(this.read(i).number===0n) {this.ip=i.partner!+1;return;}
        break;
      case 'loopEnd': {
        if(i.ingredient!==undefined) {
          const target=this.ingredient(i);
          target.value=this.checkNumber(this.read(i).number-1n,range);
        }
        const opening=this.recipe.instructions[i.partner!];
        if(this.read(opening).number!==0n) {this.ip=i.partner!+1;return;}
        break;
      }
      case 'setAside': this.ip=i.partner!+1;return;
      case 'serveWith': this.enter(i.recipe!,range);return;
      case 'put': {
        const value=this.read(i);
        this.reserve(1,range);
        bowl().push(value);
        break;
      }
      case 'fold': {
        const target=this.ingredient(i), stack=bowl(), value=this.top(stack,range);
        target.value=value.number;
        target.measure=value.measure;
        stack.pop();
        this.cells--;
        break;
      }
      case 'add': case 'remove': case 'combine': case 'divide': {
        const operand=this.read(i).number, stack=bowl(), value=this.top(stack,range);
        if (i.operation==='divide'&&operand===0n) this.fail('Division by zero.',range);
        const n=i.operation==='add'?value.number+operand:
          i.operation==='remove'?value.number-operand:
          i.operation==='combine'?value.number*operand:value.number/operand;
        stack[stack.length-1]={number:this.checkNumber(n,range),measure:value.measure};
        break;
      }
      case 'addDry': {
        let sum=0n;
        for (const [name,ingredient] of this.ingredients) {
          this.charge(1,range);
          if (ingredient.measure!=='dry') continue;
          if (ingredient.value===null) this.fail('Undefined dry ingredient: '+name,range);
          sum=this.checkNumber(sum+ingredient.value,range);
        }
        this.reserve(1,range);
        bowl().push({number:sum,measure:'dry'});
        break;
      }
      case 'liquefy': this.ingredient(i).measure='liquid'; break;
      case 'liquefyContents': {
        const stack=bowl();
        this.charge(stack.length,range);
        for(let j=0;j<stack.length;j++) stack[j]={number:stack[j].number,measure:'liquid'};
        break;
      }
      case 'stir': case 'stirIngredient': {
        const amount=i.operation==='stir'?i.amount!:this.read(i).number;
        if (amount<0n) this.fail('Negative stir depth.',range);
        const stack=bowl();
        if (stack.length<2||amount===0n) break;
        const depth=Number(amount>BigInt(stack.length-1)?BigInt(stack.length-1):amount);
        this.charge(depth+1,range);
        const value=stack.pop()!;
        stack.splice(stack.length-depth,0,value);
        break;
      }
      case 'mix': {
        const stack=bowl();
        this.charge(stack.length,range);
        for(let j=stack.length-1;j>0;j--) {
          const sample=this.random();
          if (!Number.isFinite(sample)||sample<0||sample>=1) this.fail('Invalid random sample.',range);
          const k=Math.floor(sample*(j+1));
          [stack[j],stack[k]]=[stack[k],stack[j]];
        }
        break;
      }
      case 'clean': {
        const stack=bowl();
        this.cells-=stack.length;
        this.bowls.delete(i.bowl??1);
        break;
      }
      case 'pour': {
        const stack=bowl();
        this.charge(stack.length,range);
        this.reserve(stack.length,range);
        const dish=this.stack(this.dishes,i.dish??1);
        for(const value of stack) dish.push({...value});
        break;
      }
      case 'refrigerate':
        this.finish(i.amount??0n,range);
        return;
      default: this.fail('Unsupported operation: '+i.operation,range);
    }
    this.ip++;
  }
  /** Errors are terminal; no retry of a partially performed instruction. */
  step():boolean {
    if (this.active) throw new Error('Runtime is already stepping.');
    if (this.failed) throw this.failure;
    if (this.done) return false;
    const instruction=this.recipe.instructions[this.ip];
    const range=instruction?.range??this.recipe.range;
    this.active=true;
    try {
      if(instruction?.operation==='take'&&this.inputIndex>=this.inputQueue.length&&!this.inputClosed) {
        this.waiting=instruction.ingredient??'';
        return false;
      }
      this.waiting=null;
      if (this.steps>=this.limits.steps) this.fail('Instruction limit exceeded.',range);
      this.steps++;
      this.charge(1,range);
      if (!instruction) {
        this.finish(this.recipe.serves,range);
      } else {
        this.execute(instruction);
      }
      return !this.done;
    } catch(error) {
      this.failed=true;
      this.failure=error;
      throw error;
    } finally {
      this.active=false;
    }
  }
  /** Lightweight status for execution drivers; does not copy utensil state. */
  status(): Pick<RuntimeSnapshot,'done'|'awaitingInput'|'output'|'recipe'|'instruction'> {
    return {done:this.done,awaitingInput:this.waiting,output:this.output,recipe:this.recipe.title,instruction:this.ip};
  }
  /** Lightweight instruction identity for breakpoint and step checks. */
  location():RuntimeLocation {
    return this.frameLocation(this.frame,this.frames.length);
  }
  private frameLocation(frame:Frame,depth:number):RuntimeLocation {
    const instruction=frame.callSite??frame.ip;
    const range=frame.recipe.instructions[instruction]?.range??frame.recipe.completionRange??
      {start:frame.recipe.range.end,end:frame.recipe.range.end};
    return {recipeIndex:this.program.recipes.indexOf(frame.recipe),instruction,depth,range:{...range}};
  }
  /** Expensive detached state only on demand, never in the execution loop. */
  frameSnapshots():readonly RuntimeFrameSnapshot[] {
    const copy=(map:Map<number,Value[]>)=>new Map([...map].map(([k,v])=>[k,v.map(cell=>({...cell}))]));
    return this.frames.map((frame,index)=>({
      ...this.frameLocation(frame,index+1),recipe:frame.recipe.title,
      ingredients:new Map([...frame.ingredients].map(([k,v])=>[k,{...v}])),
      bowls:copy(frame.bowls),dishes:copy(frame.dishes)
    })).reverse();
  }
  snapshot():RuntimeSnapshot {
    const copy=(map:Map<number,Value[]>)=>new Map([...map].map(([k,v])=>[k,v.map(cell=>({...cell}))]));
    return {recipe:this.recipe.title,instruction:this.ip,done:this.done,
      ingredients:new Map([...this.ingredients].map(([k,v])=>[k,{...v}])),
      bowls:copy(this.bowls),dishes:copy(this.dishes),output:this.output,
      depth:this.frames.length,awaitingInput:this.waiting};
  }
}
