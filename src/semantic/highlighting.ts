// SPDX-License-Identifier: GPL-3.0-only
import type { SemanticDocument } from './model.ts';
import type { SourceRange } from '../parser/source.ts';

/** Only color operand spans on which every preferred interpretation agrees.
 * This is reference evidence, not a guarantee of executable syntax.
 */
export function ingredientReferenceRanges(model: SemanticDocument): SourceRange[] {
  const ranges: SourceRange[] = [];
  for (const recipe of model.recipes) {
    for (const instruction of recipe.instructions) {
      const candidates = instruction.preferred;
      const first = candidates[0]?.ingredient;
      if (!first || first.status !== 'unique' || first.matches.length !== 1) continue;
      const match = first.matches[0];
      const range = match.token.range;
      if (range.end <= range.start) continue;
      if (candidates.every(candidate => {
        const ref = candidate.ingredient;
        return ref?.status === 'unique' && ref.matches.length === 1 &&
          ref.matches[0].symbol === match.symbol &&
          ref.matches[0].token.range.start === range.start &&
          ref.matches[0].token.range.end === range.end;
      })) ranges.push(range);
    }
  }
  return ranges.sort((a,b) => a.start - b.start || a.end - b.end);
}
