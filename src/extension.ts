// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import { analyzeDocument } from './semantic/model.ts';
import type { SemanticDocument } from './semantic/model.ts';
import { registerNavigation } from './providers/navigation.ts';
import { registerCompletion } from './providers/completion.ts';
import { registerStructure } from './providers/structure.ts';
import { registerHighlighting } from './providers/highlighting.ts';
import { registerFixes } from './providers/fixes.ts';
import { registerExecution } from './providers/execution.ts';
import { ExecutionLease } from './providers/execution-lease.ts';
import { registerDebugging } from './providers/debugging.ts';
import { registerDiagnostics } from './providers/diagnostics.ts';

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
  const lease=new ExecutionLease();
  context.subscriptions.push(
    ...registerExecution(lease),
    ...registerDebugging(lease),
    ...registerNavigation(modelFor),
    registerCompletion(modelFor),
    registerHighlighting(modelFor),
    vscode.workspace.onDidCloseTextDocument(document => cache.delete(document.uri.toString())),
    vscode.workspace.onDidChangeTextDocument(event => cache.delete(event.document.uri.toString())),
    ...registerStructure(modelFor),
    ...registerDiagnostics(modelFor),
    ...registerFixes(modelFor)
  );
}
