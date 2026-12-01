// SPDX-License-Identifier: GPL-3.0-only
import type { SemanticDocument } from './model.ts';
import type { SourceRange } from '../parser/source.ts';
import type { IngredientSymbol } from './symbols.ts';
import type { CandidateReferences } from './references.ts';

export interface RuntimeIssue {
  readonly code: 'possible-uninitialized-ingredient' | 'possible-bowl-underflow' | 'possible-nontermination';
  readonly range: SourceRange;
  readonly message: string;
}

/** Bounded, deliberately partial analysis. Only a single balanced interpretation
 * with unambiguous operands is eligible. No execution or interprocedural claims.
 */
export function runtimeIssues(model: SemanticDocument): RuntimeIssue[] {
  const result: RuntimeIssue[] = [];
  for (const [recipeIndex, recipe] of model.recipes.entries()) {
    const scope = recipe.selection.references.scope;
    if (recipe.loops.truncated || recipe.paths.length !== 1 ||
        recipe.instructions.length > 2048 ||
        recipe.instructions.some(i => i.context !== 'balanced' ||
          i.selection.status === 'unresolved' || i.selection.status === 'incomplete' ||
          i.selection.status === 'unrecognized') ||
        model.document.issues.some(i => i.range.start >= scope.recipe.range.start &&
          i.range.start < scope.recipe.range.end && i.code !== 'incomplete-metadata')) continue;
    const path = recipe.paths[0];
    if (path.choices.some(c => c.ingredient?.status === 'ambiguous' || c.recipe?.status === 'ambiguous')) continue;
    const undefinedValues = new Set<IngredientSymbol>([...scope.ingredients.values()].filter(s => !s.effective.initialValue));
    // Track known nonzero initial values only until a possible assignment.
    const nonzero = new Set<IngredientSymbol>([...scope.ingredients.values()].filter(s =>
      s.effective.initialValue && /[1-9]/.test(s.effective.initialValue.text)));
    const depths = new Map<string, number>();
    // Auxiliary recipes may inherit arbitrary bowl contents. An explicit Clean
    // establishes an empty bowl even when its initial depth is unknown.
    let defaultDepth: number | undefined = recipeIndex === 0 ? 0 : undefined;
    const pairs = new Map(path.pairs.map(pair => [pair.opening,pair]));
    const symbol = (c: CandidateReferences) => c.ingredient?.matches[0]?.symbol;
    const rangeAt = (index: number) => recipe.instructions[index].selection.references.instruction.sentence.range;
    // Mixing explicit and implicit ordinals is not specified. Suppress bowl
    // analysis entirely for that recipe rather than assume they alias.
    const bowls = path.choices.flatMap(c => c.interpretation.bowl ? [c.interpretation.bowl] : []);
    const mixed = bowls.some(b => b.ordinal === null) && bowls.some(b => b.ordinal !== null);
    for (let i=0; i<path.choices.length; i++) {
      const c=path.choices[i], op=c.interpretation.operation, ingredient=symbol(c);
      if (op === 'refrigerate') break;
      const operand=c.ingredient?.matches[0]?.token;
      const reads = op === 'put' || op === 'add' || op === 'remove' ||
        op === 'combine' || op === 'divide' || op === 'stirIngredient' || op === 'loopStart';
      if (reads && ingredient && operand && undefinedValues.has(ingredient)) {
        result.push({code:'possible-uninitialized-ingredient',range:operand.range,
          message:'Ingredient '+operand.text+' may be read before receiving a value.'});
        // Stop at a known potential runtime failure; avoid cascades.
        break;
      }
      if (op === 'loopStart') {
        const pair=pairs.get(i);
        if (!pair) break;
        // Only warn for a reached, initially known nonzero condition with
        // no syntactic write to it and no possible early exit in the body.
        // Unknown conjugation does not support a runtime claim.
        if (ingredient && nonzero.has(ingredient) && pair.evidence !== 'unknown') {
          const body=path.choices.slice(i+1,pair.closing+1);
          const changes=body.some(item => {
            const operation=item.interpretation.operation;
            return (operation === 'take' || operation === 'fold' || operation === 'loopEnd') &&
              symbol(item) === ingredient;
          });
          const exits=body.some(item => ['setAside','refrigerate','serveWith'].includes(item.interpretation.operation));
          if (!changes && !exits) result.push({code:'possible-nontermination',
            range:c.interpretation.verb?.range ?? rangeAt(i),
            message:'Loop condition '+operand?.text+' starts nonzero and no change or exit is evident in this loop.'});
        }
        // Do not speculate on iterations or reachability after a loop.
        // Remaining analysis of this recipe is deliberately deferred.
        break;
      }
      const bowl=c.interpretation.bowl;
      if (bowl && !mixed) {
        const key=bowl.ordinal ? bowl.ordinal.text.replace(/(?:st|nd|rd|th)$/, '').replace(/^0+(?=\d)/,'') : 'implicit';
        const depth=depths.get(key) ?? defaultDepth;
        if (['fold','add','remove','combine','divide'].includes(op) && depth === 0) {
          result.push({code:'possible-bowl-underflow',range:rangeAt(i),
            message:'This instruction requires a value on top of a mixing bowl that appears empty.'});
          break;
        }
        if (op === 'clean') depths.set(key,0);
        else if (depth !== undefined && (op === 'put' || op === 'addDry')) depths.set(key,depth+1);
        else if (depth !== undefined && op === 'fold') depths.set(key,depth-1);
      }
      if (ingredient && (op === 'take' || op === 'fold')) {
        undefinedValues.delete(ingredient);
        nonzero.delete(ingredient);
      }
      // An auxiliary call can alter bowl depth and may not return. Stop
      // rather than infer subsequent reachability or caller state.
      if (op === 'serveWith') break;
      // Add dry ingredients can read undefined values; its type selection
      // is not fully known, so do not infer further execution in that case.
      if (op === 'addDry' && undefinedValues.size) break;
    }
  }
  return result;
}
