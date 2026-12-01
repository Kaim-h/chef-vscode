// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import type { SemanticDocument } from '../semantic/model.ts';
import { occurrenceRanges } from '../semantic/occurrences.ts';
import { loopBoundaries } from '../semantic/loop-features.ts';
import type { SourceRange } from '../parser/source.ts';
import type { IngredientSymbol, RecipeSymbol } from '../semantic/symbols.ts';

type Target =
  | { kind: 'ingredient'; symbol: IngredientSymbol }
  | { kind: 'recipe'; symbol: RecipeSymbol };
interface Hit { readonly range: SourceRange; readonly target: Target }
const contains = (range: SourceRange, offset: number): boolean =>
  range.start <= offset && offset < range.end;

function hitsAt(model: SemanticDocument, offset: number): Hit[] {
  const hits: Hit[] = [];
  for (const recipe of model.recipes) {
    if (!contains(recipe.selection.references.scope.recipe.range, offset)) continue;
    for (const instruction of recipe.instructions) {
      if (!contains(instruction.selection.references.instruction.sentence.range, offset)) continue;
      for (const candidate of instruction.preferred) {
        for (const match of candidate.ingredient?.matches ?? [])
          if (contains(match.token.range, offset))
            hits.push({ range: match.token.range, target: { kind: 'ingredient', symbol: match.symbol } });
        for (const match of candidate.recipe?.matches ?? [])
          if (contains(match.token.range, offset))
            hits.push({ range: match.token.range, target: { kind: 'recipe', symbol: match.symbol } });
      }
    }
  }
  return hits.filter((hit, index) =>
    hits.findIndex(other => other.target.kind === hit.target.kind &&
      other.target.symbol === hit.target.symbol) === index);
}

function declarationRange(target: Target): SourceRange {
  return target.kind === 'ingredient' ? target.symbol.effective.name.range : target.symbol.recipe.titleRange;
}
function editorRange(document: vscode.TextDocument, range: SourceRange): vscode.Range {
  return new vscode.Range(document.positionAt(range.start), document.positionAt(range.end));
}
type ModelFor = (document: vscode.TextDocument) => SemanticDocument;

export function registerNavigation(modelFor: ModelFor): vscode.Disposable[] {
  return [
    vscode.commands.registerCommand('chef.jumpToMatchingLoop', () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== 'chef') return;
      const offset = editor.document.offsetAt(editor.selection.active);
      const pair = loopBoundaries(modelFor(editor.document)).find(p =>
        contains(p.opening, offset) || contains(p.closing, offset) ||
        p.opening.end === offset || p.closing.end === offset);
      if (!pair) {
        vscode.window.setStatusBarMessage('Chef: No unambiguous matching loop boundary at the cursor.', 3000);
        return;
      }
      const target = editorRange(editor.document,
        contains(pair.opening, offset) || pair.opening.end === offset ? pair.closing : pair.opening);
      editor.selection = new vscode.Selection(target.start, target.start);
      editor.revealRange(target, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    }),
    vscode.languages.registerDocumentHighlightProvider('chef', {
      provideDocumentHighlights(document, position, token) {
        if (token.isCancellationRequested) return [];
        const ranges = occurrenceRanges(modelFor(document), document.offsetAt(position));
        if (token.isCancellationRequested) return [];
        return ranges.map(range => new vscode.DocumentHighlight(editorRange(document, range), vscode.DocumentHighlightKind.Text));
      }
    }),
    vscode.languages.registerHoverProvider('chef', {
      provideHover(document, position, token) {
        if (token.isCancellationRequested) return undefined;
        const model = modelFor(document);
        const offset = document.offsetAt(position);
        const boundary = loopBoundaries(model).find(p => contains(p.opening, offset) || contains(p.closing, offset));
        if (boundary) {
          const opening = contains(boundary.opening, offset);
          const content = new vscode.MarkdownString();
          content.appendText(opening ? 'Loop opening' : 'Loop closing').appendMarkdown('\n\n');
          content.appendText('Structural partner: ' + document.getText(editorRange(document, opening ? boundary.closing : boundary.opening))).appendMarkdown('\n\n');
          content.appendText('Morphology: ' + (boundary.evidence === 'unknown' ? 'Unknown; structural pairing only' :
            boundary.evidence === 'dictionary-match' ? 'Dictionary match' : 'Provisional regular form'));
          return new vscode.Hover(content, editorRange(document, opening ? boundary.opening : boundary.closing));
        }
        const hits = hitsAt(model, offset);
        if (!hits.length || token.isCancellationRequested) return undefined;
        const content = new vscode.MarkdownString();
        // Source text is untrusted: use appendText rather than raw Markdown.
        if (hits.length > 1) content.appendText('Multiple possible declaration targets').appendMarkdown('\n\n');
        for (const { target } of hits) {
          if (target.kind === 'ingredient') {
            const declaration = target.symbol.effective;
            content.appendText('Ingredient: ' + declaration.name.text).appendMarkdown('\n\n');
            content.appendText('Declared initial value: ' + (declaration.initialValue?.text ?? 'Not specified')).appendMarkdown('\n\n');
            content.appendText('Measure: ' + ([declaration.modifier?.text, declaration.measure?.text].filter(Boolean).join(' ') || 'Not specified') +
              ' (' + declaration.measureKind + ')').appendMarkdown('\n\n');
            if (target.symbol.declarations.length > 1)
              content.appendText('Latest of ' + target.symbol.declarations.length + ' declarations').appendMarkdown('\n\n');
          } else {
            content.appendText('Recipe: ' + target.symbol.recipe.title).appendMarkdown('\n\n');
            content.appendText('Local ingredients: ' + target.symbol.ingredients.size).appendMarkdown('\n\n');
          }
        }
        const range = { start: Math.min(...hits.map(h => h.range.start)), end: Math.max(...hits.map(h => h.range.end)) };
        return new vscode.Hover(content, editorRange(document, range));
      }
    }),
    vscode.languages.registerDefinitionProvider('chef', {
      provideDefinition(document, position, token) {
        if (token.isCancellationRequested) return [];
        const model = modelFor(document);
        const offset = document.offsetAt(position);
        const boundary = loopBoundaries(model).find(p => contains(p.opening, offset) || contains(p.closing, offset));
        if (boundary) return [new vscode.Location(document.uri, editorRange(document,
          contains(boundary.opening, offset) ? boundary.closing : boundary.opening))];
        const hits = hitsAt(model, offset);
        if (token.isCancellationRequested) return [];
        return hits.map(hit => new vscode.Location(document.uri, editorRange(document, declarationRange(hit.target))));
      }
    })
  ];
}
