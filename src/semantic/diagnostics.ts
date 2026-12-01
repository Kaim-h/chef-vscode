// SPDX-License-Identifier: GPL-3.0-only
import type { SemanticDocument } from './model.ts';
import type { SourceRange } from '../parser/source.ts';
import { recoverPeriod } from './recovery.ts';

export interface SemanticIssue {
  readonly code: 'unrecognized-instruction' | 'missing-ingredient' | 'missing-recipe' | 'unresolved-reference' | 'possible-missing-period';
  readonly insertion?: number;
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
      if (selection.status === 'unrecognized' || selection.status === 'unresolved') {
        const recovery = recoverPeriod(sentence, model.selection.references.symbols, recipe.selection.references.scope);
        if (recovery) {
          issues.push({code: 'possible-missing-period', ...recovery});
          continue;
        }
      }
      if (selection.status === 'unrecognized') {
        issues.push({ code: 'unrecognized-instruction', range: sentence.range });
        continue;
      }
      if (selection.status !== 'unresolved') continue;
      // For an explicit built-in with exactly one named operand, keep a
      // reference-specific hint even when the generic loop fallback is missing
      // a different name. Never override a supported interpretation.
      const explicit = candidates.filter(c => c.interpretation.operation !== 'loopStart' &&
        c.interpretation.operation !== 'loopEnd');
      if (explicit.length === 1 && candidates.every(c => c === explicit[0] ||
          c.interpretation.operation === 'loopStart')) {
        const candidate = explicit[0];
        const kind = candidate.recipe ? 'recipe' : 'ingredient';
        const ref = candidate[kind];
        if (ref?.status === 'missing' && ref.tokens.length === 1) {
          issues.push({ code: kind === 'recipe' ? 'missing-recipe' : 'missing-ingredient',
            range: ref.tokens[0].range });
          continue;
        }
      }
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
