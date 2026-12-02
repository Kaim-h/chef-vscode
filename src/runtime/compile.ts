// SPDX-License-Identifier: GPL-3.0-only
import { analyzeDocument } from '../semantic/model.ts';
import type { SourceRange } from '../parser/source.ts';
import type { Operation, Utensil } from '../parser/instructions.ts';

export interface ExecutionIssue {
  readonly message: string;
  readonly range: SourceRange;
}
export interface ExecutableIngredient {
  readonly name: string;
  readonly initial: bigint | null;
  readonly measure: 'dry' | 'liquid' | 'ambiguous' | 'unspecified';
}
export interface ExecutableInstruction {
  readonly operation: Operation;
  readonly range: SourceRange;
  readonly ingredient?: string;
  readonly recipe?: number;
  readonly bowl?: number;
  readonly dish?: number;
  readonly amount?: bigint;
  /** Matching loop boundary, or closing boundary for Set aside. */
  readonly partner?: number;
}
export interface ExecutableRecipe {
  readonly title: string;
  readonly range: SourceRange;
  readonly ingredients: readonly ExecutableIngredient[];
  readonly instructions: readonly ExecutableInstruction[];
  readonly serves: bigint;
  readonly completionRange?: SourceRange;
}
export interface ExecutableProgram {
  readonly recipes: readonly ExecutableRecipe[];
}
export type CompileResult =
  | { readonly ok: true; readonly program: ExecutableProgram }
  | { readonly ok: false; readonly issues: readonly ExecutionIssue[] };

/** Strict execution gate. Editor recovery is never executable evidence.
 * Unknown morphology is deliberately unsupported in this initial profile;
 * that does not establish that an unfamiliar verb is invalid Chef.
 */
export function compileRecipe(source: string): CompileResult {
  if (source.length > 262144) return {ok:false,issues:[{
    message:'Source exceeds the initial execution profile limit (262144 UTF-16 code units).',
    range:{start:0,end:source.length}
  }]};
  const model = analyzeDocument(source);
  const issues: ExecutionIssue[] = model.document.issues.map(issue=>({
    message:'Cannot execute: '+issue.code, range:issue.range
  }));
  const recipes: ExecutableRecipe[] = [];
  const report = (message:string, range:SourceRange) => issues.push({message,range});
  if (!model.recipes.length) report('No recipe to execute.',{start:0,end:source.length});
  const scopes = model.selection.references.symbols.recipes;
  function utensil(u:Utensil | undefined, range:SourceRange): number | undefined {
    if (!u) return undefined;
    const value = u.ordinal ? Number.parseInt(u.ordinal.text,10) : 1;
    if (!Number.isSafeInteger(value) || value < 1) {
      report('Unsupported utensil ordinal: expected a positive safe integer.',range);
      return undefined;
    }
    return value;
  }
  for (const recipe of model.recipes) {
    const scope = recipe.selection.references.scope;
    const range = scope.recipe.range;
    if (recipe.loops.truncated || recipe.paths.length !== 1) {
      report('Execution requires exactly one exhaustively resolved instruction path.',range);
      continue;
    }
    const path = recipe.paths[0];
    if (path.unmatchedOpenings.length || path.unmatchedClosings.length || path.exits.some(e=>e.opening===null)) {
      report('Execution requires balanced loops and valid Set aside targets.',range);
      continue;
    }
    const partners = new Map<number,number>();
    for (const pair of path.pairs) {
      partners.set(pair.opening,pair.closing);
      partners.set(pair.closing,pair.opening);
      if (pair.evidence === 'unknown') report('Loop participle is not verified by the initial execution profile.',
        recipe.instructions[pair.closing].selection.references.instruction.sentence.range);
    }
    for (const exit of path.exits) {
      const closing = exit.opening === null ? undefined : partners.get(exit.opening);
      if (closing !== undefined) partners.set(exit.instruction,closing);
    }
    const instructions: ExecutableInstruction[] = [];
    for (const [index,candidate] of path.choices.entries()) {
      const op = candidate.interpretation;
      const instructionRange = recipe.instructions[index].selection.references.instruction.sentence.range;
      if ((op.ingredient && (candidate.ingredient?.status !== 'unique' || candidate.ingredient.matches.length !== 1)) ||
          (op.recipe && (candidate.recipe?.status !== 'unique' || candidate.recipe.matches.length !== 1))) {
        report('Execution requires a uniquely resolved operand.',instructionRange);
        continue;
      }
      const target = candidate.recipe?.matches[0]?.symbol;
      const targetIndex = target ? scopes.indexOf(target) : undefined;
      if (targetIndex === -1) report('Invalid auxiliary recipe target.',instructionRange);
      instructions.push({
        operation:op.operation, range:instructionRange,
        ingredient:candidate.ingredient?.matches[0]?.symbol.name,
        recipe:targetIndex,
        bowl:utensil(op.bowl,instructionRange), dish:utensil(op.dish,instructionRange),
        amount:op.amount ? BigInt(op.amount.text) : undefined,
        partner:partners.get(index)
      });
    }
    const ingredients = [...scope.ingredients.values()].map(symbol=>({
      name:symbol.name,
      initial:symbol.effective.initialValue ? BigInt(symbol.effective.initialValue.text) : null,
      measure:symbol.effective.measureKind
    }));
    const servesSection = scope.recipe.sections.find(s=>s.kind==='serves');
    const serves = servesSection?.metadata;
    recipes.push({title:scope.recipe.title,range,ingredients,instructions,
      serves:serves?.kind==='serves' ? BigInt(serves.count.text) : 0n,
      completionRange: servesSection?.range ?? {start:range.end,end:range.end}});
  }
  return issues.length ? {ok:false,issues} : {ok:true,program:{recipes}};
}
