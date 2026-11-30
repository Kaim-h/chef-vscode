// SPDX-License-Identifier: GPL-3.0-only

/** Half-open offsets in UTF-16 code units, matching VS Code document offsets. */
export interface SourceRange {
  readonly start: number;
  readonly end: number;
}

export interface SourceLine {
  readonly text: string;
  /** Content only, excluding the line terminator. */
  readonly range: SourceRange;
  /** Includes the original line terminator, if present. */
  readonly fullRange: SourceRange;
}

/** Preserve physical line boundaries, including CRLF, without normalizing offsets. */
export function scanLines(source: string): SourceLine[] {
  const lines: SourceLine[] = [];
  let start = 0;
  for (const match of source.matchAll(/\r\n|\n|\r/g)) {
    const end = match.index!;
    const next = end + match[0].length;
    lines.push({ text: source.slice(start, end), range: { start, end },
      fullRange: { start, end: next } });
    start = next;
  }
  lines.push({ text: source.slice(start), range: { start, end: source.length },
    fullRange: { start, end: source.length } });
  return lines;
}

export interface Paragraph {
  readonly lines: readonly SourceLine[];
  readonly range: SourceRange;
}

/** Paragraphs are separated by empty or whitespace-only physical lines. */
export function scanParagraphs(source: string): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  let pending: SourceLine[] = [];
  function flush(): void {
    if (!pending.length) return;
    paragraphs.push({ lines: pending, range: {
      start: pending[0].range.start,
      end: pending[pending.length - 1].range.end
    } });
    pending = [];
  }
  for (const line of scanLines(source)) {
    if (line.text.trim() === '') flush();
    else pending.push(line);
  }
  flush();
  return paragraphs;
}

export interface MethodSentence {
  readonly text: string;
  readonly range: SourceRange;
  readonly terminated: boolean;
}

/** Split method prose at periods, retaining incomplete final sentences.
 * The caller supplies the method body only, excluding its section header.
 */
export function scanSentences(source: string, range: SourceRange): MethodSentence[] {
  if (!Number.isInteger(range.start) || !Number.isInteger(range.end) ||
      range.start < 0 || range.end < range.start || range.end > source.length) {
    throw new RangeError('Invalid method body range');
  }
  const result: MethodSentence[] = [];
  let start = range.start;
  function emit(end: number, terminated: boolean): void {
    const raw = source.slice(start, end);
    const leading = raw.length - raw.trimStart().length;
    const text = raw.trim();
    if (text.length) {
      const offset = start + leading;
      result.push({ text, range: { start: offset, end: offset + text.length }, terminated });
    }
    start = end;
  }
  for (let i = range.start; i < range.end; i++) {
    if (source[i] === '.') emit(i + 1, true);
  }
  emit(range.end, false);
  return result;
}
