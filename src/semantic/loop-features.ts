// SPDX-License-Identifier: GPL-3.0-only
import type { SemanticDocument, SemanticRecipe } from './model.ts';
import type { SourceRange } from '../parser/source.ts';
import type { LoopPair } from './loops.ts';
import { analyzeLoops } from './loops.ts';
import { participleSuggestions } from './morphology.ts';

export interface LoopBoundary {
  readonly opening: SourceRange;
  readonly closing: SourceRange;
  readonly body: SourceRange;
  readonly evidence: LoopPair['evidence'];
}

const key = (p: LoopPair) => p.opening + ':' + p.closing;
export function loopBoundaries(model: SemanticDocument): LoopBoundary[] {
  const result: LoopBoundary[] = [];
  for (const recipe of model.recipes) {
    if (recipe.loops.truncated || !recipe.paths.length ||
        recipe.instructions.some(i => i.context !== 'balanced' ||
          i.selection.status === 'unresolved')) continue;
    const scope = recipe.selection.references.scope.recipe;
    if (scope.sections.filter(s => s.kind === 'method').length !== 1) continue;
    const others = recipe.paths.slice(1).map(p => new Set(p.pairs.map(key)));
    for (const pair of recipe.paths[0].pairs) {
      if (!others.every(set => set.has(key(pair)))) continue;
      const opening = pair.condition.interpretation.verb?.range;
      const closing = pair.decrement.interpretation.conjugatedVerb?.range;
      if (!opening || !closing) continue;
      const body = {
        start: recipe.instructions[pair.opening].selection.references.instruction.sentence.range.start,
        end: recipe.instructions[pair.closing].selection.references.instruction.sentence.range.end
      };
      result.push({ opening, closing, body, evidence: pair.evidence });
    }
  }
  return result.sort((a,b) => a.opening.start - b.opening.start);
}

/** Analyze completed instructions before the current sentence separately:
 * an unfinished closing must not invalidate the prefix. Require the same
 * innermost opening on every exhaustive path, not merely a plausible path.
 */
export function closingSuggestions(recipe: SemanticRecipe, sentenceStart: number) {
  if (recipe.selection.references.scope.recipe.sections.filter(s => s.kind === 'method').length !== 1) return [];
  const instructions = recipe.selection.instructions.filter(i =>
    i.references.instruction.sentence.range.end <= sentenceStart);
  if (!instructions.length || instructions.some(i =>
    i.status === 'incomplete' || i.status === 'unrecognized' || i.status === 'unresolved')) return [];
  const analysis = analyzeLoops({ ...recipe.selection, instructions });
  if (analysis.truncated || !analysis.paths.length) return [];
  const paths = analysis.paths;
  if (paths.some(p => p.unmatchedClosings.length || p.exits.some(e => e.opening === null))) return [];
  const top = paths[0].unmatchedOpenings.at(-1);
  if (top === undefined || !paths.every(p => p.unmatchedOpenings.at(-1) === top)) return [];
  const verb = paths[0].choices[top].interpretation.verb?.text;
  return verb ? participleSuggestions(verb) : [];
}
