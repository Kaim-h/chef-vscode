// SPDX-License-Identifier: GPL-3.0-only
import { participles } from './participles.ts';
import { agidParticiples } from './agid-participles.ts';

export type VerbEvidence = 'dictionary-match' | 'regular-match' | 'unknown';
export type VerbMatcher = (opening: string, closing: string) => VerbEvidence;
export interface ParticipleSuggestion {
  readonly form: string;
  readonly evidence: 'dictionary-match' | 'regular-match';
}

function key(word: string): string {
  return word.normalize('NFC').toLowerCase();
}

/** The dictionary is positive evidence, not a list of permitted Chef verbs.
 * Unknown words and nonmatching forms are never rejected by this module.
 */
export function participleSuggestions(opening: string): readonly ParticipleSuggestion[] {
  const base = key(opening);
  if (!base) return [];
  const known = Object.hasOwn(participles, base) ? participles[base] :
    Object.hasOwn(agidParticiples, base) ? agidParticiples[base] : undefined;
  if (known) return known.map(form => ({ form, evidence: 'dictionary-match' }));
  // Only suggest regular spellings for ASCII alphabetic bases. Stress and
  // irregularity are not inferable from spelling; suggestions are provisional.
  if (!/^[a-z]+$/.test(base)) return [];
  let form = base + 'ed';
  if (base.endsWith('e')) form = base + 'd';
  else if (/[^aeiou]y$/.test(base)) form = base.slice(0, -1) + 'ied';
  const forms = [form];
  // A separate alternative, not a claim that consonant doubling is mandatory.
  if (/[aeiou][^aeiouwxy]$/.test(base) && /[^aeiou][aeiou][^aeiouwxy]$/.test(base))
    forms.push(base + base.slice(-1) + 'ed');
  return forms.map(form => ({ form, evidence: 'regular-match' }));
}

export const verbEvidence: VerbMatcher = (opening, closing) =>
  participleSuggestions(opening).find(entry => entry.form === key(closing))?.evidence ?? 'unknown';
