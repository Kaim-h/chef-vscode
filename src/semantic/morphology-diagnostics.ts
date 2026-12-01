// SPDX-License-Identifier: GPL-3.0-only
import type { SemanticDocument } from './model.ts';
import type { SourceRange } from '../parser/source.ts';
import { loopBoundaries } from './loop-features.ts';
import { participleSuggestions } from './morphology.ts';

export interface MorphologyIssue {
  readonly code: 'possible-participle-mismatch';
  readonly range: SourceRange;
  readonly message: string;
  readonly forms: readonly string[];
}

/** Narrow linguistic hint, not a language validity assertion. Recognize
 * common regularization mistakes for known verbs with agreed loop partners.
 * Other unknown forms (including deliberate custom forms) remain silent.
 */
export function morphologyIssues(model: SemanticDocument, source: string): MorphologyIssue[] {
  const issues: MorphologyIssue[] = [];
  for (const pair of loopBoundaries(model)) {
    if (pair.evidence !== 'unknown' || model.document.issues.some(issue =>
        issue.range.start < pair.body.end && issue.range.end > pair.body.start)) continue;
    const opening = source.slice(pair.opening.start,pair.opening.end);
    const base = opening.normalize('NFC').toLowerCase();
    const closing = source.slice(pair.closing.start,pair.closing.end).normalize('NFC').toLowerCase();
    if (!/^[a-z]+$/.test(base)) continue;
    const forms = participleSuggestions(base).filter(s => s.evidence === 'dictionary-match').map(s => s.form);
    if (!forms.length || forms.includes(closing)) continue;
    const regularizations = new Set([base+'ed', base.endsWith('e') ? base+'d' : base+'ed']);
    if (/[^aeiou]y$/.test(base)) regularizations.add(base.slice(0,-1)+'ied');
    if (!regularizations.has(closing)) continue;
    issues.push({code:'possible-participle-mismatch',range:pair.closing,forms,
      message:'Possible participle mismatch for '+opening+': dictionary forms are '+forms.join(', ')+'. Custom forms may be intentional.'});
  }
  return issues;
}
