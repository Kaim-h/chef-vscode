// SPDX-License-Identifier: GPL-3.0-only
import type { CandidateReferences } from './references.ts';
import type { RecipeSelection } from './selection.ts';

import { verbEvidence } from './morphology.ts';
import type { VerbEvidence, VerbMatcher } from './morphology.ts';
export type { VerbEvidence, VerbMatcher } from './morphology.ts';
export interface LoopPair {
  readonly opening: number;
  readonly closing: number;
  readonly condition: CandidateReferences;
  readonly decrement: CandidateReferences;
  readonly evidence: VerbEvidence;
}
export interface ExitTarget {
  readonly instruction: number;
  readonly opening: number | null;
}
export interface LoopPath {
  readonly choices: readonly CandidateReferences[];
  readonly pairs: readonly LoopPair[];
  readonly exits: readonly ExitTarget[];
  readonly unmatchedOpenings: readonly number[];
  readonly unmatchedClosings: readonly number[];
}
export interface LoopAnalysis {
  readonly paths: readonly LoopPath[];
  /** A truncated search cannot establish unique or exhaustive results. */
  readonly truncated: boolean;
}

/** Positive evidence only: never reject an unknown, irregular or custom form. */
export const regularVerbEvidence: VerbMatcher = (opening, closing) => {
  const base = opening.toLowerCase(), end = closing.toLowerCase();
  const forms = new Set([base + 'ed']);
  if (base.endsWith('e')) forms.add(base + 'd');
  if (/[^aeiou]y$/.test(base)) forms.add(base.slice(0, -1) + 'ied');
  if (/[aeiou][^aeiouwxy]$/.test(base)) forms.add(base + base.slice(-1) + 'ed');
  return forms.has(end) ? 'regular-match' : 'unknown';
};

interface State {
  choices: CandidateReferences[];
  stack: number[];
  pairs: LoopPair[];
  exits: ExitTarget[];
  unmatchedClosings: number[];
}

/** Explore supported interpretations without conflating unknown morphology with
 * invalidity. Paths are bounded to avoid exponential work on editor input.
 * Unrecognized/incomplete sentences terminate the analysis conservatively.
 */
export function analyzeLoops(recipe: RecipeSelection, matcher: VerbMatcher = verbEvidence,
    maxPaths = 128, maxWork = 100000): LoopAnalysis {
  if (!Number.isSafeInteger(maxPaths) || maxPaths < 1) throw new RangeError('Invalid path limit');
  if (!Number.isSafeInteger(maxWork) || maxWork < 1) throw new RangeError('Invalid work limit');
  let work = 0;
  let states: State[] = [{ choices: [], stack: [], pairs: [], exits: [], unmatchedClosings: [] }];
  let truncated = false;
  for (const [index, instruction] of recipe.instructions.entries()) {
    if (!instruction.preferred.length) return { paths: [], truncated: true };
    const next: State[] = [];
    for (const state of states) {
      for (const candidate of instruction.preferred) {
        if (next.length >= maxPaths) { truncated = true; break; }
        // Single-choice steps own their state and need no array copying.
        // Charge branching copies against a separate work budget.
        work += instruction.preferred.length === 1 ? 1 :
          1 + state.choices.length + state.stack.length + state.pairs.length +
          state.exits.length + state.unmatchedClosings.length;
        if (work > maxWork) return { paths: [], truncated: true };
        const copy: State = instruction.preferred.length === 1 ? state :
          { choices: [...state.choices], stack: [...state.stack], pairs: [...state.pairs],
            exits: [...state.exits], unmatchedClosings: [...state.unmatchedClosings] };
        copy.choices.push(candidate);
        const op = candidate.interpretation.operation;
        if (op === 'loopStart') copy.stack.push(index);
        else if (op === 'loopEnd') {
          const opening = copy.stack.pop();
          if (opening === undefined) copy.unmatchedClosings.push(index);
          else {
            const condition = copy.choices[opening];
            const evidence = matcher(condition.interpretation.verb?.text ?? '',
              candidate.interpretation.conjugatedVerb?.text ?? '');
            copy.pairs.push({ opening, closing: index, condition, decrement: candidate, evidence });
          }
        } else if (op === 'setAside') {
          copy.exits.push({ instruction: index, opening: copy.stack[copy.stack.length - 1] ?? null });
        }
        next.push(copy);
      }
      if (next.length >= maxPaths && state !== states[states.length - 1]) { truncated = true; break; }
    }
    states = next;
  }
  return { truncated, paths: states.map(s => ({ choices: s.choices, pairs: s.pairs, exits: s.exits,
    unmatchedOpenings: s.stack, unmatchedClosings: s.unmatchedClosings })) };
}

/** Structural preference only. Unknown inflections do not disqualify a path.
 * If no complete balanced path exists, retain all recovery paths.
 */
export function balancedPaths(analysis: LoopAnalysis): readonly LoopPath[] {
  if (analysis.truncated) return [];
  const balanced = analysis.paths.filter(p => !p.unmatchedOpenings.length &&
    !p.unmatchedClosings.length && p.exits.every(e => e.opening !== null));
  return balanced.length ? balanced : analysis.paths;
}
