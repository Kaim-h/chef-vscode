// SPDX-License-Identifier: GPL-3.0-only
import type { SourceLine, SourceRange } from './source.ts';

export interface Token {
  readonly text: string;
  readonly range: SourceRange;
}
export type MeasureKind = 'dry' | 'liquid' | 'ambiguous' | 'unspecified';
export interface IngredientDeclaration {
  readonly range: SourceRange;
  readonly name: Token | null;
  readonly initialValue: Token | null;
  readonly modifier: Token | null;
  readonly measure: Token | null;
  readonly measureKind: MeasureKind;
}
export type Metadata =
  | { readonly kind: 'cookingTime'; readonly amount: Token; readonly unit: Token }
  | { readonly kind: 'oven'; readonly temperature: Token; readonly gasMark: Token | null }
  | { readonly kind: 'serves'; readonly count: Token };

const dry = /^(?:g|kg|pinch|pinches)$/;
const liquid = /^(?:ml|l|dash|dashes)$/;
const ambiguous = /^(?:cups?|teaspoons?|tablespoons?)$/;
function measureKind(text: string): MeasureKind {
  if (dry.test(text)) return 'dry';
  if (liquid.test(text)) return 'liquid';
  if (ambiguous.test(text)) return 'ambiguous';
  return 'unspecified';
}
function token(line: SourceLine, start: number, end: number): Token {
  return { text: line.text.slice(start, end), range: {
    start: line.range.start + start, end: line.range.start + end
  } };
}

/** Integer lexemes are preserved rather than converted to JS numbers.
 * Other numeric forms remain an open compatibility question.
 */
export function parseIngredient(line: SourceLine): IngredientDeclaration {
  const words = Array.from(line.text.matchAll(/\S+/g), m =>
    token(line, m.index!, m.index! + m[0].length));
  let cursor = 0;
  let initialValue: Token | null = null;
  let modifier: Token | null = null;
  let measure: Token | null = null;
  if (/^\d+$/.test(words[cursor]?.text ?? '')) initialValue = words[cursor++];
  if (/^(?:heaped|level)$/.test(words[cursor]?.text ?? '') &&
      measureKind(words[cursor + 1]?.text ?? '') !== 'unspecified') {
    modifier = words[cursor++];
  }
  if (measureKind(words[cursor]?.text ?? '') !== 'unspecified') measure = words[cursor++];
  const name = cursor < words.length
    ? token(line, words[cursor].range.start - line.range.start,
      words[words.length - 1].range.end - line.range.start)
    : null;
  return { range: line.range, name, initialValue, modifier, measure,
    measureKind: modifier ? 'dry' : measureKind(measure?.text ?? '') };
}

/** Only fully matched metadata is structured; the original header is retained by the caller. */
export function parseMetadata(line: SourceLine): Metadata | null {
  const text = line.text;
  const cooking = /^\s*Cooking time:\s+(\d+)\s+(hours?|minutes?)\.\s*$/.exec(text);
  if (cooking) {
    const start = text.indexOf(cooking[1], text.indexOf(':') + 1);
    const unitStart = text.indexOf(cooking[2], start + cooking[1].length);
    return { kind: 'cookingTime', amount: token(line, start, start + cooking[1].length),
      unit: token(line, unitStart, unitStart + cooking[2].length) };
  }
  const oven = /^\s*Pre-heat oven to\s+(\d+)\s+degrees Celsius(?:\s+\(gas mark\s+(\d+)\))?\.\s*$/.exec(text);
  if (oven) {
    const start = text.indexOf(oven[1], text.indexOf('to') + 2);
    const gasStart = oven[2] === undefined ? -1 : text.indexOf(oven[2], text.indexOf('gas mark') + 8);
    return { kind: 'oven', temperature: token(line, start, start + oven[1].length),
      gasMark: oven[2] === undefined ? null : token(line, gasStart, gasStart + oven[2].length) };
  }
  const serves = /^\s*Serves\s+(\d+)\.\s*$/.exec(text);
  if (serves) {
    const start = text.indexOf(serves[1]);
    return { kind: 'serves', count: token(line, start, start + serves[1].length) };
  }
  return null;
}
