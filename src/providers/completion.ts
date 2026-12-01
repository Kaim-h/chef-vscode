// SPDX-License-Identifier: GPL-3.0-only
import * as vscode from 'vscode';
import type { SemanticDocument } from '../semantic/model.ts';
import { closingSuggestions } from '../semantic/loop-features.ts';
import { ingredientKey, recipeKey } from '../semantic/symbols.ts';

const openings = ['Take', 'Put', 'Fold', 'Add', 'Remove', 'Combine', 'Divide',
  'Liquefy', 'Stir', 'Mix', 'Clean', 'Pour', 'Set aside', 'Serve with', 'Refrigerate'];

type ModelFor = (document: vscode.TextDocument) => SemanticDocument;

export function registerCompletion(modelFor: ModelFor): vscode.Disposable {
  return vscode.languages.registerCompletionItemProvider('chef', {
    provideCompletionItems(document, position, cancellation) {
      if (cancellation.isCancellationRequested) return [];
      const offset = document.offsetAt(position);
      const source = document.getText();
      const model = modelFor(document);
      // Include trailing whitespace within the current paragraph, including
      // the empty method body immediately after typing its header.
      const recipe = model.recipes.find(r => r.selection.references.scope.recipe.sections.some(section =>
        section.kind === 'method' && offset >= section.header.fullRange.end &&
        (offset <= section.range.end ||
          (offset > section.range.end && /^[ \t]*(?:\r\n|\r|\n)?[ \t]*$/.test(source.slice(section.range.end, offset))))));
      if (!recipe || cancellation.isCancellationRequested) return [];
      const section = recipe.selection.references.scope.recipe.sections.find(s =>
        s.kind === 'method' && offset >= s.header.fullRange.end &&
        (offset <= s.range.end || /^[ \t]*(?:\r\n|\r|\n)?[ \t]*$/.test(source.slice(s.range.end, offset))));
      if (!section) return [];
      const bodyStart = section.header.fullRange.end;
      const start = Math.max(bodyStart, source.lastIndexOf('.', offset - 1) + 1);
      const raw = source.slice(start, offset);
      const prefix = raw.trimStart();
      const prefixStart = offset - prefix.length;
      // Avoid replacing existing text after the cursor. Completion in the
      // middle of an operand is intentionally deferred.
      const right = source.slice(offset, document.offsetAt(document.lineAt(position.line).range.end));
      if (/^\S/.test(right) && !right.startsWith('.')) return [];
      function item(label: string, from: number, kind: vscode.CompletionItemKind, detail: string): vscode.CompletionItem {
        const result = new vscode.CompletionItem(label, kind);
        result.range = new vscode.Range(document.positionAt(from), position);
        result.insertText = label;
        result.detail = detail;
        return result;
      }
      // VS Code requires completion ranges to be single-line.
      const lineStart = document.offsetAt(new vscode.Position(position.line, 0));
      const closing = /^[\p{L}]+(?:[-'][\p{L}]+)*(?:\s+[^.]+?)?\s+until\s+([\p{L}]*)$/u.exec(prefix);
      if (closing) {
        const query = closing[1], from = offset - query.length;
        if (from < lineStart || (right.trim() && right.trim() !== '.')) return [];
        return closingSuggestions(recipe, start)
          .filter(s => s.form.startsWith(query.toLowerCase()))
          .map(s => item(s.form, from, vscode.CompletionItemKind.Keyword,
            'Loop participle · ' + (s.evidence === 'dictionary-match' ? 'dictionary' : 'provisional regular form')));
      }
      const call = /^Serve\s+with\s+([\s\S]*)$/.exec(prefix);
      if (call) {
        const query = call[1], from = offset - query.length;
        if (from < lineStart) return [];
        const titles = new Set(model.selection.references.symbols.recipes.map(r => r.recipe.title).filter(Boolean));
        return [...titles].filter(title => recipeKey(title).startsWith(recipeKey(query)))
          .map(title => item(title, from, vscode.CompletionItemKind.Function, 'Recipe'));
      }
      if (/^[\p{L}]*$/u.test(prefix) || /^(?:Set|Serve)\s+\p{L}*$/u.test(prefix)) {
        if (prefixStart < lineStart) return [];
        return openings.filter(word => word.toLowerCase().startsWith(prefix.toLowerCase()))
          .map(word => item(word, prefixStart, vscode.CompletionItemKind.Keyword, 'Chef instruction'));
      }
      // A single arbitrary verb may open a loop. Do not restrict it to a
      // culinary dictionary. Offer only names compatible with the typed prefix.
      const operand = /^[\p{L}]+(?:[-'][\p{L}]+)*\s+([\s\S]*)$/u.exec(prefix);
      if (!operand) return [];
      const query = operand[1], from = offset - query.length;
      if (from < lineStart) return [];
      const symbols = recipe.selection.references.scope.ingredients;
      const suggestions = new Map<string, string>();
      for (const symbol of symbols.values()) {
        const name = ingredientKey(symbol.effective.name.text);
        const initial = symbol.effective.initialValue?.text ?? 'Not specified';
        if (name.startsWith(ingredientKey(query))) suggestions.set(name, initial);
        if (query.startsWith('the ') && ('the ' + name).startsWith(ingredientKey(query)))
          suggestions.set('the ' + name, initial);
      }
      return [...suggestions].map(([name, value]) =>
        item(name, from, vscode.CompletionItemKind.Variable, 'Ingredient · initial value: ' + value));
    }
  }, ' ');
}
