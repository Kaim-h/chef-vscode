// SPDX-License-Identifier: GPL-3.0-only
import type { CandidateReferences, InstructionReferences, ReferenceModel, RecipeReferences } from './references.ts';

export interface CandidateAssessment {
  readonly candidate: CandidateReferences;
  readonly evidence: 'supported' | 'missing-reference';
}
export interface InstructionSelection {
  readonly references: InstructionReferences;
  readonly assessments: readonly CandidateAssessment[];
  /** Declaration-supported candidates, or all candidates if none are supported. */
  readonly preferred: readonly CandidateReferences[];
  /** Provisional, not a proof of valid syntax or executable semantics. */
  readonly status: 'incomplete' | 'unrecognized' | 'unresolved' | 'ambiguous' | 'unique';
}
export interface RecipeSelection {
  readonly references: RecipeReferences;
  readonly instructions: readonly InstructionSelection[];
}
export interface SelectionModel {
  readonly references: ReferenceModel;
  readonly recipes: readonly RecipeSelection[];
}

export function assessInstruction(references: InstructionReferences): InstructionSelection {
  const assessments: CandidateAssessment[] = references.candidates.map(candidate => ({
    candidate,
    evidence: candidate.ingredient?.status === 'missing' || candidate.recipe?.status === 'missing'
      ? 'missing-reference' : 'supported'
  }));
  const supported = assessments.filter(a => a.evidence === 'supported').map(a => a.candidate);
  const preferred = supported.length ? supported : references.candidates;
  let status: InstructionSelection['status'];
  if (!references.instruction.sentence.terminated) status = 'incomplete';
  else if (!preferred.length) status = 'unrecognized';
  else if (!supported.length) status = 'unresolved';
  else if (preferred.length > 1 ||
      preferred.some(c => c.ingredient?.status === 'ambiguous' || c.recipe?.status === 'ambiguous'))
    status = 'ambiguous';
  else status = 'unique';
  return { references, assessments, preferred, status };
}

/** Keep all original candidates available for later contextual analysis.
 * No built-in/loop precedence or morphology decision is made here.
 * A supported candidate has no missing named references; this does not
 * imply its operands are initialized, its loop is balanced, or it is valid.
 */
export function assessDocument(references: ReferenceModel): SelectionModel {
  return { references, recipes: references.recipes.map(recipe => ({
    references: recipe,
    instructions: recipe.instructions.map(assessInstruction)
  })) };
}
