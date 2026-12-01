// SPDX-License-Identifier: GPL-3.0-only
import { parseDocument } from '../parser/document.ts';
import type { ChefDocument } from '../parser/document.ts';
import { resolveDocument } from './references.ts';
import type { CandidateReferences } from './references.ts';
import { assessDocument } from './selection.ts';
import type { InstructionSelection, RecipeSelection, SelectionModel } from './selection.ts';
import { analyzeLoops, balancedPaths } from './loops.ts';
import { verbEvidence } from './morphology.ts';
import type { LoopAnalysis, LoopPath, VerbMatcher } from './loops.ts';

export interface AnalysisOptions {
  readonly verbMatcher?: VerbMatcher;
  readonly maxPaths?: number;
  readonly maxWork?: number;
}
export interface ContextualInstruction {
  readonly selection: InstructionSelection;
  /** Preferred candidates across retained structural paths, or local evidence
   * when structural analysis is unavailable. Never a validity guarantee. */
  readonly preferred: readonly CandidateReferences[];
  readonly context: 'balanced' | 'recovery' | 'unavailable';
}
export interface SemanticRecipe {
  readonly selection: RecipeSelection;
  readonly loops: LoopAnalysis;
  readonly paths: readonly LoopPath[];
  readonly instructions: readonly ContextualInstruction[];
}
export interface SemanticDocument {
  readonly document: ChefDocument;
  readonly selection: SelectionModel;
  readonly recipes: readonly SemanticRecipe[];
}

export function analyzeDocument(source: string, options: AnalysisOptions = {}): SemanticDocument {
  const document = parseDocument(source);
  const selection = assessDocument(resolveDocument(document));
  const recipes = selection.recipes.map(recipe => {
    const loops = analyzeLoops(recipe, options.verbMatcher ?? verbEvidence,
      options.maxPaths, options.maxWork);
    const paths = balancedPaths(loops);
    const context: ContextualInstruction['context'] = !paths.length ? 'unavailable' :
      paths.every(p => !p.unmatchedOpenings.length && !p.unmatchedClosings.length &&
        p.exits.every(e => e.opening !== null)) ? 'balanced' : 'recovery';
    // In recovery, do not narrow local candidates based on broken structures.
    const instructions = recipe.instructions.map((local, index): ContextualInstruction => ({
      selection: local, context,
      preferred: context === 'balanced'
        ? [...new Set(paths.map(path => path.choices[index]))]
        : local.preferred
    }));
    return { selection: recipe, loops, paths, instructions };
  });
  return { document, selection, recipes };
}
