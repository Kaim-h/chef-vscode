// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import type { SemanticDocument } from '../semantic/model.ts';
import { suggestedFixes } from '../semantic/fixes.ts';

type ModelFor = (document: vscode.TextDocument) => SemanticDocument;

export function registerFixes(modelFor: ModelFor): vscode.Disposable[] {
  return [
    vscode.languages.registerCodeActionsProvider('chef', {
      provideCodeActions(document, range, context, token) {
        if (token.isCancellationRequested || (context.only && !context.only.contains(vscode.CodeActionKind.QuickFix))) return [];
        const actions: vscode.CodeAction[] = [];
        const version = document.version;
        for (const fix of suggestedFixes(modelFor(document), document.getText())) {
          if (token.isCancellationRequested) return [];
          const diagnosticRange = new vscode.Range(document.positionAt(fix.diagnosticRange.start),
            document.positionAt(fix.diagnosticRange.end));
          if (!range.intersection(diagnosticRange)) continue;
          const matching = context.diagnostics.filter(d => d.source === 'Chef' &&
            d.code === fix.code && d.range.isEqual(diagnosticRange));
          if (!matching.length) continue;
          const action = new vscode.CodeAction(fix.title, vscode.CodeActionKind.QuickFix);
          action.diagnostics = matching;
          // A command revalidates the document version and the actual proposed
          // fix on application, rather than returning an unversioned edit.
          action.command = {title:fix.title, command:'chef.applySuggestedFix',
            arguments:[document.uri.toString(), version, fix.code, fix.range.start, fix.range.end, fix.replacement]};
          actions.push(action);
        }
        return actions;
      }
    }, {providedCodeActionKinds:[vscode.CodeActionKind.QuickFix]}),
    vscode.commands.registerCommand('chef.applySuggestedFix', async (
      uri: string, version: number, code: string, start: number, end: number, replacement: string
    ) => {
      const document = vscode.workspace.textDocuments.find(d => d.uri.toString() === uri);
      if (!document || document.isClosed || document.languageId !== 'chef' || document.version !== version) return false;
      const fix = suggestedFixes(modelFor(document),document.getText()).find(f =>
        f.code === code && f.range.start === start && f.range.end === end && f.replacement === replacement);
      if (!fix) return false;
      // Use the active editor's version-aware edit path. Do not switch
      // editors or edit a document that is no longer the active target.
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document !== document || document.version !== version) return false;
      const range = new vscode.Range(document.positionAt(start),document.positionAt(end));
      return editor.edit(builder => builder.replace(range, replacement));
    })
  ];
}
