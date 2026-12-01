// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import type { SemanticDocument } from '../semantic/model.ts';
import { semanticIssues } from '../semantic/diagnostics.ts';
import { runtimeIssues } from '../semantic/runtime-diagnostics.ts';
import { morphologyIssues } from '../semantic/morphology-diagnostics.ts';
import { loopIssues } from '../semantic/loop-diagnostics.ts';
import type { LoopIssue } from '../semantic/loop-diagnostics.ts';
import type { SemanticIssue } from '../semantic/diagnostics.ts';
import type { ParseIssue } from '../parser/document.ts';

type ModelFor = (document: vscode.TextDocument) => SemanticDocument;
const messages: Record<ParseIssue['code'] | SemanticIssue['code'] | LoopIssue['code'], string> = {
  'unmatched-loop-opening': 'No matching loop closing instruction found for this opening.',
  'unmatched-loop-closing': 'No matching loop opening instruction found for this closing.',
  'outside-loop-exit': 'Set aside has no enclosing loop to exit.',
  'possible-missing-period': 'Possible missing period between two instructions.',
  'unrecognized-instruction': 'Instruction is not recognized by the current Chef parser.',
  'missing-ingredient': 'No declared ingredient matches this reference.',
  'missing-recipe': 'No recipe title matches this reference. Check the auxiliary recipe name.',
  'unresolved-reference': 'Cannot resolve this instruction’s references. Check ingredient or recipe names and missing punctuation.',
  'missing-title': 'Recipe title is missing.',
  'incomplete-title': 'Recipe title should end with a period.',
  'missing-method': 'Recipe has no Method section.',
  'duplicate-section': 'Recipe section appears more than once.',
  'section-order': 'Recipe sections appear out of order.',
  'incomplete-sentence': 'Method sentence should end with a period.',
  'unexpected-paragraph': 'Unexpected paragraph within recipe sections.',
  'missing-ingredient-name': 'Ingredient declaration has no name.',
  'incomplete-metadata': 'Metadata is incomplete or not recognized by the current parser.',
  'incomplete-header': 'Section header should end with a period.',
  'unexpected-section-body': 'Unexpected text following a metadata header.'
};

export function registerDiagnostics(modelFor: ModelFor): vscode.Disposable[] {
  const collection = vscode.languages.createDiagnosticCollection('chef');
  const pending = new Map<string, ReturnType<typeof setTimeout>>();
  function cancel(key: string): void {
    const timer = pending.get(key);
    if (timer !== undefined) clearTimeout(timer);
    pending.delete(key);
  }
  function refresh(document: vscode.TextDocument): void {
    if (document.languageId !== 'chef' || document.isClosed) {
      collection.delete(document.uri);
      return;
    }
    const model = modelFor(document);
    const issues = [...model.document.issues, ...semanticIssues(model), ...loopIssues(model), ...morphologyIssues(model, document.getText()), ...runtimeIssues(model)];
    collection.set(document.uri, issues.map(issue => {
      const range = new vscode.Range(document.positionAt(issue.range.start), document.positionAt(issue.range.end));
      const severity = issue.code === 'possible-participle-mismatch' ? vscode.DiagnosticSeverity.Information :
        issue.code === 'duplicate-section' || issue.code === 'missing-ingredient-name'
        ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning;
      const diagnostic = new vscode.Diagnostic(range, 'message' in issue ? issue.message : messages[issue.code], severity);
      diagnostic.source = 'Chef';
      diagnostic.code = issue.code;
      return diagnostic;
    }));
  }
  function schedule(document: vscode.TextDocument): void {
    const key = document.uri.toString();
    cancel(key);
    collection.delete(document.uri);
    if (document.languageId !== 'chef' || document.isClosed) return;
    pending.set(key, setTimeout(() => {
      pending.delete(key);
      refresh(document);
    }, 200));
  }
  const subscriptions = [
    collection,
    vscode.workspace.onDidOpenTextDocument(schedule),
    vscode.workspace.onDidChangeTextDocument(event => {
      if (event.contentChanges.length) schedule(event.document);
    }),
    vscode.workspace.onDidCloseTextDocument(document => {
      cancel(document.uri.toString());
      collection.delete(document.uri);
    }),
    { dispose() { for (const key of pending.keys()) cancel(key); } }
  ];
  for (const document of vscode.workspace.textDocuments) schedule(document);
  return subscriptions;
}
