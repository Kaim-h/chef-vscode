// SPDX-License-Identifier: GPL-3.0-only
import type { SemanticDocument } from './model.ts';
import type { SourceRange } from '../parser/source.ts';

export interface SemanticIssue {
  readonly code: 'unrecognized-instruction' | 'missing-ingredient' | 'missing-recipe' | 'unresolved-reference';
  readonly range: SourceRange;
}

/** Report only evidence shared by all local interpretations. Loop search
 * is not a prerequisite: neither recovery nor truncation proves invalidity.
 */
export function semanticIssues(model: SemanticDocument): SemanticIssue[] {
  const issues: SemanticIssue[] = [];
  for (const recipe of model.recipes) {
    for (const { selection } of recipe.instructions) {
      const { instruction, candidates } = selection.references;
      const sentence = instruction.sentence;
      if (!sentence.terminated) continue;
      if (selection.status === 'unrecognized') {
        issues.push({ code: 'unrecognized-instruction', range: sentence.range });
        continue;
      }
      if (selection.status !== 'unresolved') continue;
      // Narrow the underline only when every candidate agrees on the
      // reference kind and exact span, including article alternatives.
      // A lone generic loop interpretation can also be the residue of a
      // malformed built-in instruction (including a swallowed period).
      // Do not claim a precise missing operand in that case.
      if (candidates.every(candidate => candidate.interpretation.operation === 'loopStart')) {
        issues.push({ code: 'unresolved-reference', range: sentence.range });
        continue;
      }
      let agreed = false;
      for (const kind of ['ingredient', 'recipe'] as const) {
        const first = candidates[0]?.[kind];
        const range = first?.tokens[0]?.range;
        if (!range) continue;
        if (candidates.every(candidate => {
          const ref = candidate[kind];
          return ref?.status === 'missing' && ref.tokens.length > 0 &&
            ref.tokens.every(token => token.range.start === range.start && token.range.end === range.end);
        })) {
          issues.push({ code: kind === 'ingredient' ? 'missing-ingredient' : 'missing-recipe', range });
          agreed = true;
          break;
        }
      }
      if (!agreed) issues.push({ code: 'unresolved-reference', range: sentence.range });
    }
  }
  return issues;
}
