// SPDX-License-Identifier: GPL-3.0-only
import type { ChefDocument, Recipe } from '../parser/document.ts';
import type { IngredientDeclaration, Token } from '../parser/declarations.ts';

export interface NamedDeclaration extends IngredientDeclaration {
  readonly name: Token;
}
export interface IngredientSymbol {
  readonly name: string;
  readonly declarations: readonly NamedDeclaration[];
  readonly effective: NamedDeclaration;
}
export interface RecipeSymbol {
  readonly recipe: Recipe;
  readonly ingredients: ReadonlyMap<string, IngredientSymbol>;
}
export interface SymbolIndex {
  readonly recipes: readonly RecipeSymbol[];
  readonly byTitle: ReadonlyMap<string, readonly RecipeSymbol[]>;
}
export type Lookup<T> =
  | { readonly status: 'missing' }
  | { readonly status: 'unique'; readonly symbol: T }
  | { readonly status: 'ambiguous'; readonly symbols: readonly T[] };

/** Method line breaks are insignificant. Case is preserved for ingredients
 * because broader ingredient case rules are not specified.
 */
export function ingredientKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Case-insensitive recipe lookup follows the original author examples. */
export function recipeKey(name: string): string {
  return ingredientKey(name).toLowerCase();
}

export function buildSymbols(document: ChefDocument): SymbolIndex {
  const recipes: RecipeSymbol[] = [];
  const byTitle = new Map<string, RecipeSymbol[]>();
  for (const recipe of document.recipes) {
    const groups = new Map<string, NamedDeclaration[]>();
    for (const section of recipe.sections) {
      for (const declaration of section.ingredients) {
        if (!declaration.name) continue;
        const named: NamedDeclaration = { ...declaration, name: declaration.name };
        const key = ingredientKey(named.name.text);
        const existing = groups.get(key);
        if (existing) existing.push(named);
        else groups.set(key, [named]);
      }
    }
    const ingredients = new Map<string, IngredientSymbol>();
    for (const [name, declarations] of groups) {
      ingredients.set(name, { name, declarations, effective: declarations[declarations.length - 1] });
    }
    const symbol: RecipeSymbol = { recipe, ingredients };
    recipes.push(symbol);
    const key = recipeKey(recipe.title);
    if (!key) continue;
    const existing = byTitle.get(key);
    if (existing) existing.push(symbol);
    else byTitle.set(key, [symbol]);
  }
  return { recipes, byTitle };
}

export function lookupIngredient(scope: RecipeSymbol, name: string): Lookup<IngredientSymbol> {
  const symbol = scope.ingredients.get(ingredientKey(name));
  return symbol ? { status: 'unique', symbol } : { status: 'missing' };
}

export function lookupRecipe(index: SymbolIndex, title: string): Lookup<RecipeSymbol> {
  const symbols = index.byTitle.get(recipeKey(title)) ?? [];
  if (symbols.length === 0) return { status: 'missing' };
  if (symbols.length === 1) return { status: 'unique', symbol: symbols[0] };
  return { status: 'ambiguous', symbols };
}
