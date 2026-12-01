// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import type { SemanticDocument } from '../semantic/model.ts';
import { loopBoundaries } from '../semantic/loop-features.ts';
import type { SourceRange } from '../parser/source.ts';
import type { SectionKind } from '../parser/document.ts';

type ModelFor = (document: vscode.TextDocument) => SemanticDocument;
const sectionNames: Record<SectionKind, string> = {
  ingredients: 'Ingredients', cookingTime: 'Cooking time', oven: 'Pre-heat oven',
  method: 'Method', serves: 'Serves'
};
function rangeOf(document: vscode.TextDocument, range: SourceRange): vscode.Range {
  return new vscode.Range(document.positionAt(range.start), document.positionAt(range.end));
}

export function registerStructure(modelFor: ModelFor): vscode.Disposable[] {
  return [
    vscode.languages.registerDocumentSymbolProvider('chef', {
      provideDocumentSymbols(document, token) {
        if (token.isCancellationRequested) return [];
        const model = modelFor(document);
        if (token.isCancellationRequested) return [];
        return model.document.recipes.filter(recipe => recipe.title.length > 0).map(recipe => {
          const root = new vscode.DocumentSymbol(recipe.title, '', vscode.SymbolKind.Function,
            rangeOf(document, recipe.range), rangeOf(document, recipe.titleRange));
          root.children = recipe.sections.map(section => {
            const node = new vscode.DocumentSymbol(sectionNames[section.kind], '', vscode.SymbolKind.Namespace,
              rangeOf(document, section.range), rangeOf(document, section.header.range));
            for (const ingredient of section.ingredients) {
              if (!ingredient.name) continue;
              node.children.push(new vscode.DocumentSymbol(ingredient.name.text,
                [ingredient.initialValue?.text, ingredient.modifier?.text, ingredient.measure?.text].filter(Boolean).join(' '),
                vscode.SymbolKind.Variable, rangeOf(document, ingredient.range),
                rangeOf(document, ingredient.name.range)));
            }
            return node;
          });
          return root;
        });
      }
    }),
    vscode.languages.registerFoldingRangeProvider('chef', {
      provideFoldingRanges(document, _context, token) {
        if (token.isCancellationRequested) return [];
        const model = modelFor(document);
        if (token.isCancellationRequested) return [];
        const folds: vscode.FoldingRange[] = [];
        const starts = new Set<number>();
        function add(range: SourceRange, kind: vscode.FoldingRangeKind): void {
          const { start, end } = rangeOf(document, range);
          const last = end.character === 0 ? end.line - 1 : end.line;
          if (last <= start.line || starts.has(start.line)) return;
          starts.add(start.line);
          folds.push(new vscode.FoldingRange(start.line, last, kind));
        }
        for (const recipe of model.document.recipes) {
          if (recipe.title) add(recipe.range, vscode.FoldingRangeKind.Region);
          for (const section of recipe.sections) add(section.range, vscode.FoldingRangeKind.Region);
          for (const prose of recipe.prose) add(prose, vscode.FoldingRangeKind.Comment);
        }
        // Only fold when neither boundary line contains unrelated instructions.
        for (const pair of loopBoundaries(model)) {
          const range = rangeOf(document, pair.body);
          if (range.start.line >= range.end.line ||
              document.lineAt(range.start.line).text.slice(0, range.start.character).trim() ||
              document.lineAt(range.end.line).text.slice(range.end.character).trim()) continue;
          add(pair.body, vscode.FoldingRangeKind.Region);
        }
        return folds.sort((a, b) => a.start - b.start || b.end - a.end);
      }
    })
  ];
}
