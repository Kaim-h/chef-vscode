// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import { analyzeDocument } from './semantic/model.ts';
import type { SemanticDocument } from './semantic/model.ts';
import { registerNavigation } from './providers/navigation.ts';
import { registerCompletion } from './providers/completion.ts';

/** Cache only open Chef documents; invalidate when a document closes or changes. */
export function activate(context: vscode.ExtensionContext): void {
  const cache = new Map<string, { version: number; model: SemanticDocument }>();
  function modelFor(document: vscode.TextDocument): SemanticDocument {
    const key = document.uri.toString();
    const cached = cache.get(key);
    if (cached?.version === document.version) return cached.model;
    const model = analyzeDocument(document.getText());
    cache.set(key, { version: document.version, model });
    return model;
  }
  context.subscriptions.push(
    ...registerNavigation(modelFor),
    registerCompletion(modelFor),
    vscode.workspace.onDidCloseTextDocument(document => cache.delete(document.uri.toString())),
    vscode.workspace.onDidChangeTextDocument(event => cache.delete(event.document.uri.toString())),
    // First provider: recipe-level outline, shared by both extension hosts.
    vscode.languages.registerDocumentSymbolProvider('chef', {
      provideDocumentSymbols(document, token) {
        if (token.isCancellationRequested) return [];
        const model = modelFor(document);
        return model.document.recipes.filter(recipe => recipe.title.length > 0).map(recipe =>
          new vscode.DocumentSymbol(recipe.title, '', vscode.SymbolKind.Function,
            new vscode.Range(document.positionAt(recipe.range.start), document.positionAt(recipe.range.end)),
            new vscode.Range(document.positionAt(recipe.titleRange.start), document.positionAt(recipe.titleRange.end))));
      }
    })
  );
}
