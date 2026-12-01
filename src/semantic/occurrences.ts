// SPDX-License-Identifier: GPL-3.0-only
import type { SemanticDocument } from './model.ts';
import type { SourceRange } from '../parser/source.ts';
import type { Reference } from './references.ts';
import type { IngredientSymbol, RecipeSymbol } from './symbols.ts';
import { loopBoundaries } from './loop-features.ts';

type Symbol = IngredientSymbol | RecipeSymbol;
interface Occurrence { readonly symbol: Symbol; readonly range: SourceRange }
const contains = (r: SourceRange, offset: number) => r.start <= offset && offset < r.end;

function agreed<T extends Symbol>(refs: readonly (Reference<T> | null)[]): Occurrence | undefined {
  const first = refs[0];
  if (!first || first.status !== 'unique' || first.matches.length !== 1) return;
  const {symbol, token} = first.matches[0];
  const range = token.range;
  if (refs.every(r => r?.status === 'unique' && r.matches.length === 1 &&
      r.matches[0].symbol === symbol && r.matches[0].token.range.start === range.start &&
      r.matches[0].token.range.end === range.end)) return {symbol, range};
}

/** Highlight whole resolved names, not substrings. Symbol identity preserves
 * recipe scope; ambiguous references never contribute speculative occurrences.
 */
export function occurrenceRanges(model: SemanticDocument, offset: number): SourceRange[] {
  const pair = loopBoundaries(model).find(p => contains(p.opening, offset) || contains(p.closing, offset));
  if (pair) return [pair.opening, pair.closing];
  const occurrences: Occurrence[] = [];
  for (const recipe of model.recipes) {
    const scope = recipe.selection.references.scope;
    if (scope.recipe.titleRange.end > scope.recipe.titleRange.start)
      occurrences.push({symbol:scope, range:scope.recipe.titleRange});
    for (const symbol of scope.ingredients.values()) {
      for (const declaration of symbol.declarations)
        occurrences.push({symbol, range:declaration.name.range});
    }
    for (const instruction of recipe.instructions) {
      const ingredient = agreed(instruction.preferred.map(c => c.ingredient));
      const target = agreed(instruction.preferred.map(c => c.recipe));
      if (ingredient) occurrences.push(ingredient);
      if (target) occurrences.push(target);
    }
  }
  const hits = occurrences.filter(o => contains(o.range,offset));
  if (!hits.length || hits.some(h => h.symbol !== hits[0].symbol)) return [];
  const ranges = occurrences.filter(o => o.symbol === hits[0].symbol).map(o => o.range)
    .sort((a,b)=>a.start-b.start || a.end-b.end);
  return ranges.filter((r,i)=>!i || r.start!==ranges[i-1].start || r.end!==ranges[i-1].end);
}
