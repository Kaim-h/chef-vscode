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
}
const defaults: RuntimeLimits = {steps:100000,work:1000000,cells:10000,output:65536,bits:4096};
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
}
export interface RuntimeOptions {
  readonly limits?: Partial<RuntimeLimits>;
  readonly random?: ()=>number;
}
/** One explicit instruction per step. No host APIs, automatic execution or
 * blocking input. Control flow and auxiliary frames are a subsequent checkpoint.
 */
export class ChefRuntime {
  private readonly recipe: ExecutableRecipe;
  private readonly limits: RuntimeLimits;
  private readonly random: ()=>number;
  private readonly ingredients = new Map<string,Ingredient>();
  private readonly bowls = new Map<number,Value[]>();
  private readonly dishes = new Map<number,Value[]>();
  private ip=0;
  private steps=0;
  private work=0;
  private cells=0;
  private output='';
  private done=false;
  private failure: unknown = null;
  constructor(program:ExecutableProgram, options:RuntimeOptions={}) {
    if (!program.recipes.length) throw new RangeError('No executable recipe');
    this.recipe=program.recipes[0];
    this.limits={...defaults,...options.limits};
    for (const n of Object.values(this.limits))
      if (!Number.isSafeInteger(n)||n<1) throw new RangeError('Invalid runtime limit');
    this.random=options.random??Math.random;
    for (const i of this.recipe.ingredients) {
      if (i.initial!==null) this.checkNumber(i.initial,this.recipe.range);
      this.ingredients.set(i.name,{value:i.initial,measure:i.measure});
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
        this.emit(i.amount??0n,range);
        this.done=true;
        break;
      default: this.fail('Operation not implemented in this runtime checkpoint: '+i.operation,range);
    }
  }
  /** Errors are terminal; no retry of a partially performed instruction. */
  step():boolean {
    if (this.failure!==null) throw this.failure;
    if (this.done) return false;
    const instruction=this.recipe.instructions[this.ip];
    const range=instruction?.range??this.recipe.range;
    try {
      if (this.steps>=this.limits.steps) this.fail('Instruction limit exceeded.',range);
      this.steps++;
      this.charge(1,range);
      if (!instruction) {
        this.emit(this.recipe.serves,range);
        this.done=true;
      } else {
        this.execute(instruction);
        this.ip++;
      }
      return !this.done;
    } catch(error) {
      this.failure=error;
      throw error;
    }
  }
  snapshot():RuntimeSnapshot {
    const copy=(map:Map<number,Value[]>)=>new Map([...map].map(([k,v])=>[k,v.map(cell=>({...cell}))]));
    return {recipe:this.recipe.title,instruction:this.ip,done:this.done,
      ingredients:new Map([...this.ingredients].map(([k,v])=>[k,{...v}])),
      bowls:copy(this.bowls),dishes:copy(this.dishes),output:this.output};
  }
}
