// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import type { SemanticDocument } from '../semantic/model.ts';
import { ingredientReferenceRanges } from '../semantic/highlighting.ts';

import { loopBoundaries } from '../semantic/loop-features.ts';

const legend = new vscode.SemanticTokensLegend(['chefIngredient', 'chefLoopOpening', 'chefLoopClosing'], []);
export function registerHighlighting(modelFor: (document: vscode.TextDocument) => SemanticDocument): vscode.Disposable {
  return vscode.languages.registerDocumentSemanticTokensProvider('chef', {
    provideDocumentSemanticTokens(document, token) {
      if (token.isCancellationRequested) return undefined;
      const model = modelFor(document);
      const ranges = [
        ...ingredientReferenceRanges(model).map(range => ({...range, type: 0})),
        ...loopBoundaries(model).flatMap(pair => [
          {...pair.opening, type: 1}, {...pair.closing, type: 2}
        ])
      ].sort((a,b) => a.start - b.start || a.end - b.end);
      const builder = new vscode.SemanticTokensBuilder(legend);
      // VS Code semantic tokens must be single-line, sorted and nonoverlapping.
      let previousEnd = 0;
      for (const range of ranges) {
        if (token.isCancellationRequested) return undefined;
        if (range.start < previousEnd) continue;
        previousEnd = range.end;
        const start = document.positionAt(range.start);
        const end = document.positionAt(range.end);
        for (let line = start.line; line <= end.line; line++) {
          const text = document.lineAt(line).text;
          const from = line === start.line ? start.character : 0;
          const to = line === end.line ? end.character : text.length;
          if (to > from && text.slice(from,to).trim()) builder.push(line, from, to-from, range.type, 0);
        }
      }
      return builder.build();
    }
  }, legend);
}
