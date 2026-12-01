// SPDX-License-Identifier: GPL-3.0-only
import type { MethodSentence, SourceRange } from '../parser/source.ts';
import { parseInstruction } from '../parser/instructions.ts';
import { resolveInstruction } from './references.ts';
import type { RecipeSymbol, SymbolIndex } from './symbols.ts';

export interface PeriodRecovery {
  readonly range: SourceRange;
  readonly insertion: number;
}

/** Diagnose a possible single missing period, without rewriting the AST.
 * Only two independently declaration-supported built-ins are sufficient
 * evidence. The caller must first rule out a supported unsplit sentence.
 * Cap both sentence size and candidate count to bound speculative work.
 */
export function recoverPeriod(sentence: MethodSentence, symbols: SymbolIndex,
    scope: RecipeSymbol): PeriodRecovery | undefined {
  if (!sentence.terminated || sentence.text.length > 2048) return;
  const whole = resolveInstruction(symbols, scope, parseInstruction(sentence));
  if (whole.candidates.some(c => c.ingredient?.status !== 'missing' &&
      c.recipe?.status !== 'missing')) return;
  const boundaries = [...sentence.text.matchAll(/\s+(?=[A-Z])/g)];
  if (boundaries.length > 32) return;
  const supportedBuiltin = (text: string, start: number): boolean => {
    const parsed = parseInstruction({ text, range: { start, end: start + text.length }, terminated: true });
    const refs = resolveInstruction(symbols, scope, parsed);
    return refs.candidates.some(c => c.interpretation.operation !== 'loopStart' &&
      c.interpretation.operation !== 'loopEnd' &&
      (!c.ingredient || c.ingredient.status === 'unique') &&
      (!c.recipe || c.recipe.status === 'unique'));
  };
  let recovery: PeriodRecovery | undefined;
  for (const gap of boundaries) {
    const left = gap.index!;
    const right = left + gap[0].length;
    if (!supportedBuiltin(sentence.text.slice(0, left) + '.', sentence.range.start) ||
        !supportedBuiltin(sentence.text.slice(right), sentence.range.start + right)) continue;
    if (recovery) return; // More than one plausible insertion: do not guess.
    const insertion = sentence.range.start + left;
    recovery = { insertion, range: { start: insertion - 1, end: insertion } };
  }
  return recovery;
}
