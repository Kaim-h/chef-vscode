// SPDX-License-Identifier: GPL-3.0-only
import { scanParagraphs, scanSentences } from './source.ts';
import { parseInstruction } from './instructions.ts';
import type { Instruction } from './instructions.ts';
import { parseIngredient, parseMetadata } from './declarations.ts';
import type { IngredientDeclaration, Metadata } from './declarations.ts';
import type { SourceRange, MethodSentence, SourceLine } from './source.ts';

export type SectionKind = 'ingredients' | 'cookingTime' | 'oven' | 'method' | 'serves';
export interface Section {
  readonly kind: SectionKind;
  readonly range: SourceRange;
  readonly header: SourceLine;
  readonly lines: readonly SourceLine[];
  readonly sentences: readonly MethodSentence[];
  readonly instructions: readonly Instruction[];
  readonly ingredients: readonly IngredientDeclaration[];
  readonly metadata: Metadata | null;
}
export interface Recipe {
  readonly title: string;
  readonly titleRange: SourceRange;
  readonly range: SourceRange;
  readonly prose: readonly SourceRange[];
  readonly sections: readonly Section[];
}
export interface ParseIssue {
  readonly code: 'missing-title' | 'incomplete-title' | 'missing-method' |
    'duplicate-section' | 'section-order' | 'incomplete-sentence' | 'unexpected-paragraph' | 'missing-ingredient-name' | 'incomplete-metadata' | 'incomplete-header' | 'unexpected-section-body';
  readonly range: SourceRange;
}
export interface ChefDocument {
  readonly recipes: readonly Recipe[];
  readonly issues: readonly ParseIssue[];
}

const order: readonly SectionKind[] = ['ingredients', 'cookingTime', 'oven', 'method', 'serves'];
function classify(text: string): SectionKind | undefined {
  const s = text.trim();
  if (s === 'Ingredients.' || s === 'Ingredients') return 'ingredients';
  if (s === 'Method.' || s === 'Method') return 'method';
  if (/^Cooking time:/.test(s)) return 'cookingTime';
  if (/^Pre-heat oven to\b/.test(s)) return 'oven';
  if (/^Serves(?:\s|\.|$)/.test(s)) return 'serves';
  return undefined;
}

/** Parse paragraph-level structure; incomplete content remains available to the editor.
 * Title recognition after a method is a recovery heuristic, not semantic validation.
 */
export function parseDocument(source: string): ChefDocument {
  const recipes: Recipe[] = [];
  const issues: ParseIssue[] = [];
  let current: { title: string; titleRange: SourceRange; range: SourceRange;
    prose: SourceRange[]; sections: Section[] } | undefined;
  function finish(): void {
    if (!current) return;
    if (!current.sections.some(s => s.kind === 'method'))
      issues.push({ code: 'missing-method', range: current.titleRange });
    recipes.push(current);
    current = undefined;
  }
  function begin(line: SourceLine, missing = false): void {
    const title = missing ? '' : line.text.trim().replace(/\.$/, '');
    const start = missing ? line.range.start : line.range.start + line.text.length - line.text.trimStart().length;
    current = { title, titleRange: { start, end: start + title.length },
      range: line.range, prose: [], sections: [] };
    if (missing) issues.push({ code: 'missing-title', range: current.titleRange });
    else if (!line.text.trimEnd().endsWith('.'))
      issues.push({ code: 'incomplete-title', range: line.range });
  }
  const paragraphs = scanParagraphs(source);
  for (let index = 0; index < paragraphs.length; index++) {
    const paragraph = paragraphs[index];
    const first = paragraph.lines[0];
    const kind = classify(first.text);
    if (!current) {
      begin(first, kind !== undefined);
      if (!kind) {
        if (paragraph.lines.length > 1) {
          current!.prose.push({ start: paragraph.lines[1].range.start, end: paragraph.range.end });
          current!.range = paragraph.range;
        }
        continue;
      }
    }
    if (kind) {
      const recipe = current!;
      if ((kind === 'ingredients' || kind === 'method') && !first.text.trimEnd().endsWith('.'))
        issues.push({ code: 'incomplete-header', range: first.range });
      const previous = recipe.sections[recipe.sections.length - 1];
      if (recipe.sections.some(s => s.kind === kind))
        issues.push({ code: 'duplicate-section', range: first.range });
      if (previous && order.indexOf(kind) < order.indexOf(previous.kind))
        issues.push({ code: 'section-order', range: first.range });
      const sentences = kind === 'method' ? scanSentences(source, {
        start: first.fullRange.end > paragraph.range.end ? paragraph.range.end : first.fullRange.end,
        end: paragraph.range.end
      }) : [];
      for (const sentence of sentences)
        if (!sentence.terminated) issues.push({ code: 'incomplete-sentence', range: sentence.range });
      const lines = paragraph.lines.slice(1);
      const ingredients = kind === 'ingredients' ? lines.map(parseIngredient) : [];
      const metadata = kind === 'cookingTime' || kind === 'oven' || kind === 'serves'
        ? parseMetadata(first) : null;
      if ((kind === 'cookingTime' || kind === 'oven' || kind === 'serves') && lines.length)
        issues.push({ code: 'unexpected-section-body',
          range: { start: lines[0].range.start, end: paragraph.range.end } });
      for (const ingredient of ingredients)
        if (!ingredient.name) issues.push({ code: 'missing-ingredient-name', range: ingredient.range });
      if ((kind === 'cookingTime' || kind === 'oven' || kind === 'serves') && !metadata)
        issues.push({ code: 'incomplete-metadata', range: first.range });
      recipe.sections.push({ kind, range: paragraph.range, header: first,
        lines, sentences, instructions: sentences.map(parseInstruction), ingredients, metadata });
      recipe.range = { start: recipe.range.start, end: paragraph.range.end };
    } else if (current!.sections.some(s => s.kind === 'method' || s.kind === 'serves') &&
        paragraph.lines.length === 1 &&
        (first.text.trimEnd().endsWith('.') || index === paragraphs.length - 1 ||
         classify(paragraphs[index + 1].lines[0].text) !== undefined)) {
      finish();
      begin(first);
    } else {
      if (current!.sections.length)
        issues.push({ code: 'unexpected-paragraph', range: paragraph.range });
      current!.prose.push(paragraph.range);
      current!.range = { start: current!.range.start, end: paragraph.range.end };
    }
  }
  finish();
  return { recipes, issues };
}
