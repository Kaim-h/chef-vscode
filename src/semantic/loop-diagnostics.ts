// SPDX-License-Identifier: GPL-3.0-only
import type { SemanticDocument } from './model.ts';
import type { SourceRange } from '../parser/source.ts';

export interface LoopIssue {
  readonly code: 'unmatched-loop-opening' | 'unmatched-loop-closing' | 'outside-loop-exit';
  readonly range: SourceRange;
}

/** Only report a boundary defect shared by every exhaustive retained path.
 * Missing references and malformed section structure can change the available
 * interpretations, so leave those recipes to the existing diagnostics.
 * Unknown morphology is not evidence of a mismatch.
 */
export function loopIssues(model: SemanticDocument): LoopIssue[] {
  const issues: LoopIssue[] = [];
  for (const recipe of model.recipes) {
    const scope = recipe.selection.references.scope.recipe;
    if (recipe.loops.truncated || !recipe.paths.length ||
        recipe.instructions.some(i => i.selection.status === 'unresolved' ||
          i.selection.status === 'unrecognized' || i.selection.status === 'incomplete') ||
        model.document.issues.some(i => i.range.start >= scope.range.start &&
          i.range.start < scope.range.end && i.code !== 'incomplete-metadata')) continue;
    const paths = recipe.paths;
    for (const [index, instruction] of recipe.instructions.entries()) {
      const candidates = instruction.selection.preferred;
      const sentence = instruction.selection.references.instruction.sentence;
      if (paths.every(path => path.unmatchedOpenings.includes(index))) {
        // Incomplete typing at the end of a method is common. The range is
        // the opening verb rather than its independent condition ingredient.
        const verb = candidates[0]?.interpretation.verb;
        issues.push({ code: 'unmatched-loop-opening', range: verb?.range ?? sentence.range });
      } else if (paths.every(path => path.unmatchedClosings.includes(index))) {
        const verb = candidates.find(c => c.interpretation.operation === 'loopEnd')?.interpretation.conjugatedVerb;
        issues.push({ code: 'unmatched-loop-closing', range: verb?.range ?? sentence.range });
      } else if (paths.every(path => path.exits.some(e => e.instruction === index && e.opening === null))) {
        issues.push({ code: 'outside-loop-exit', range: sentence.range });
      }
    }
  }
  return issues;
}
