// SPDX-License-Identifier: GPL-3.0-only
import type { SourceRange } from '../parser/source.ts';
import type { SemanticDocument } from './model.ts';
import { semanticIssues } from './diagnostics.ts';
import { morphologyIssues } from './morphology-diagnostics.ts';

export interface SuggestedFix {
  readonly code: string;
  readonly diagnosticRange: SourceRange;
  readonly range: SourceRange;
  readonly replacement: string;
  readonly title: string;
}

/** Recompute from the current text; never trust an old diagnostic's edit offset. */
export function suggestedFixes(model: SemanticDocument, source: string): SuggestedFix[] {
  const result: SuggestedFix[] = [];
  for (const issue of model.document.issues) {
    if (issue.code !== 'incomplete-title' && issue.code !== 'incomplete-header' &&
        issue.code !== 'incomplete-sentence') continue;
    const end = issue.range.start + source.slice(issue.range.start,issue.range.end).trimEnd().length;
    if (end <= issue.range.start || source[end-1] === '.') continue;
    result.push({code:issue.code,diagnosticRange:issue.range,range:{start:end,end},
      replacement:'.',title:'Insert missing period'});
  }
  for (const issue of semanticIssues(model)) {
    if (issue.code !== 'possible-missing-period' || issue.insertion === undefined) continue;
    result.push({code:issue.code,diagnosticRange:issue.range,
      range:{start:issue.insertion,end:issue.insertion},replacement:'.',title:'Insert possible missing period'});
  }
  for (const issue of morphologyIssues(model,source)) {
    for (const form of issue.forms) {
      const old = source.slice(issue.range.start,issue.range.end);
      const replacement = old === old.toUpperCase() ? form.toUpperCase() :
        /^[A-Z][a-z]+$/.test(old) ? form[0].toUpperCase()+form.slice(1) : form;
      result.push({code:issue.code,diagnosticRange:issue.range,range:issue.range,
        replacement,title:'Replace with '+replacement});
    }
  }
  return result;
}
