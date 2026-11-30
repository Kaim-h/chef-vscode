// SPDX-License-Identifier: GPL-3.0-only
import type { Token } from '../parser/declarations.ts';
import type { Instruction, Interpretation } from '../parser/instructions.ts';
import type { ChefDocument } from '../parser/document.ts';
import { buildSymbols, lookupIngredient, lookupRecipe } from './symbols.ts';
import type { IngredientSymbol, RecipeSymbol, SymbolIndex } from './symbols.ts';

export interface ReferenceMatch<T> {
  readonly token: Token;
  readonly symbol: T;
}
export interface Reference<T> {
  readonly tokens: readonly Token[];
  readonly matches: readonly ReferenceMatch<T>[];
  readonly status: 'missing' | 'unique' | 'ambiguous';
}
export interface CandidateReferences {
  readonly interpretation: Interpretation;
  readonly ingredient: Reference<IngredientSymbol> | null;
  readonly recipe: Reference<RecipeSymbol> | null;
}
export interface InstructionReferences {
  readonly instruction: Instruction;
  readonly candidates: readonly CandidateReferences[];
}
export interface RecipeReferences {
  readonly scope: RecipeSymbol;
  readonly instructions: readonly InstructionReferences[];
}
export interface ReferenceModel {
  readonly symbols: SymbolIndex;
  readonly recipes: readonly RecipeReferences[];
}

function reference<T>(tokens: readonly Token[], matches: readonly ReferenceMatch<T>[]): Reference<T> {
  const count = new Set(matches.map(match => match.symbol)).size;
  return { tokens, matches, status: count === 0 ? 'missing' : count === 1 ? 'unique' : 'ambiguous' };
}

export function resolveIngredient(scope: RecipeSymbol, tokens: readonly Token[]): Reference<IngredientSymbol> {
  const matches: ReferenceMatch<IngredientSymbol>[] = [];
  for (const token of tokens) {
    const lookup = lookupIngredient(scope, token.text);
    if (lookup.status === 'unique') matches.push({ token, symbol: lookup.symbol });
    else if (lookup.status === 'ambiguous')
      for (const symbol of lookup.symbols) matches.push({ token, symbol });
  }
  return reference(tokens, matches);
}

export function resolveRecipe(index: SymbolIndex, token: Token): Reference<RecipeSymbol> {
  const lookup = lookupRecipe(index, token.text);
  const matches = lookup.status === 'missing' ? [] :
    (lookup.status === 'unique' ? [lookup.symbol] : lookup.symbols).map(symbol => ({ token, symbol }));
  return reference([token], matches);
}

/** Resolve each interpretation separately, without selecting an operation.
 * Missing declarations and undefined initial values are distinct states.
 */
export function resolveInstruction(index: SymbolIndex, scope: RecipeSymbol,
    instruction: Instruction): InstructionReferences {
  return {
    instruction,
    candidates: instruction.candidates.map(interpretation => ({
      interpretation,
      ingredient: interpretation.ingredient
        ? resolveIngredient(scope, [interpretation.ingredient, ...(interpretation.ingredientAlternatives ?? [])])
        : null,
      recipe: interpretation.recipe ? resolveRecipe(index, interpretation.recipe) : null
    }))
  };
}

/** Construct a finite model even when the recipe call graph contains cycles. */
export function resolveDocument(document: ChefDocument): ReferenceModel {
  const symbols = buildSymbols(document);
  return {
    symbols,
    recipes: symbols.recipes.map(scope => ({
      scope,
      instructions: scope.recipe.sections.flatMap(section =>
        section.instructions.map(instruction => resolveInstruction(symbols, scope, instruction)))
    }))
  };
}
