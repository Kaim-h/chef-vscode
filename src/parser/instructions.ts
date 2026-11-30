// SPDX-License-Identifier: GPL-3.0-only
import type { MethodSentence } from './source.ts';
import type { Token } from './declarations.ts';

export type Operation = 'take' | 'put' | 'fold' | 'add' | 'remove' | 'combine' |
  'divide' | 'addDry' | 'liquefy' | 'liquefyContents' | 'stir' | 'stirIngredient' |
  'mix' | 'clean' | 'pour' | 'loopStart' | 'loopEnd' | 'setAside' | 'serveWith' | 'refrigerate';
export interface Utensil {
  readonly kind: 'bowl' | 'dish';
  readonly ordinal: Token | null;
}
export interface Interpretation {
  readonly operation: Operation;
  readonly ingredient?: Token;
  /** Other plausible ingredient spellings, pending symbol resolution. */
  readonly ingredientAlternatives?: readonly Token[];
  readonly bowl?: Utensil;
  readonly dish?: Utensil;
  readonly amount?: Token;
  readonly recipe?: Token;
  readonly verb?: Token;
  readonly conjugatedVerb?: Token;
}
export interface Instruction {
  readonly sentence: MethodSentence;
  readonly candidates: readonly Interpretation[];
}

// Named groups preserve exact source offsets, including wrapped prose.
const ingredient = '(?<article>the\\s+)?(?<ingredient>\\S(?:.*?\\S)?)';
const bowl = '(?:the\\s+)?(?:(?<bowl>\\d+(?:st|nd|rd|th))\\s+)?mixing\\s+bowl';
const dish = '(?:the\\s+)?(?:(?<dish>\\d+(?:st|nd|rd|th))\\s+)?baking\\s+dish';
const amount = '(?<amount>\\d+)';
const verb = '[\\p{L}]+(?:[-\'][\\p{L}]+)*';
type Rule = readonly [Operation, RegExp];
function rule(operation: Operation, pattern: string): Rule {
  return [operation, new RegExp('^(?:' + pattern + ')\\.$', 'dsu')];
}
const rules: Rule[] = [
  rule('take', 'Take\\s+' + ingredient + '\\s+from\\s+(?:the\\s+)?refrigerator'),
  rule('put', 'Put\\s+' + ingredient + '\\s+into\\s+' + bowl),
  rule('fold', 'Fold\\s+' + ingredient + '\\s+into\\s+' + bowl),
  rule('addDry', 'Add\\s+dry\\s+ingredients(?:\\s+to\\s+' + bowl + ')?'),
  ...([['add', 'Add', 'to'], ['remove', 'Remove', 'from'],
    ['combine', 'Combine', 'into'], ['divide', 'Divide', 'into']] as const)
    .map(([op, word, prep]) => rule(op, word + '\\s+' + ingredient +
      '(?:\\s+' + prep + '\\s+' + bowl + ')?')),
  rule('liquefyContents', 'Liqu(?:efy|ify)\\s+contents\\s+of\\s+' + bowl),
  rule('liquefy', 'Liqu(?:efy|ify)\\s+' + ingredient),
  rule('stir', 'Stir(?:\\s+' + bowl + ')?\\s+for\\s+' + amount + '\\s+minutes'),
  rule('stirIngredient', 'Stir\\s+' + ingredient + '\\s+into\\s+' + bowl),
  rule('mix', 'Mix(?:\\s+' + bowl + ')?\\s+well'),
  rule('clean', 'Clean\\s+' + bowl),
  rule('pour', 'Pour\\s+contents\\s+of\\s+' + bowl + '\\s+into\\s+' + dish),
  rule('setAside', 'Set\\s+aside'),
  rule('serveWith', 'Serve\\s+with\\s+(?<recipe>\\S(?:.*?\\S)?)'),
  rule('refrigerate', 'Refrigerate(?:\\s+for\\s+' + amount + '\\s+hours)?'),
  rule('loopEnd', '(?<verb>' + verb + ')(?:\\s+' + ingredient + ')?\\s+until\\s+(?<conjugatedVerb>' + verb + ')'),
  rule('loopStart', '(?<verb>' + verb + ')\\s+' + ingredient)
];
const bowlOperations = new Set<Operation>(['put', 'fold', 'add', 'remove', 'combine',
  'divide', 'addDry', 'liquefyContents', 'stir', 'stirIngredient', 'mix', 'clean', 'pour']);

export function parseInstruction(sentence: MethodSentence): Instruction {
  const candidates: Interpretation[] = [];
  if (!sentence.terminated) return { sentence, candidates };
  for (const [operation, re] of rules) {
    const match = re.exec(sentence.text);
    if (!match) continue;
    function token(name: string): Token | undefined {
      const span = match!.indices?.groups?.[name];
      if (!span) return undefined;
      return { text: sentence.text.slice(span[0], span[1]), range: {
        start: sentence.range.start + span[0], end: sentence.range.start + span[1]
      } };
    }
    // Keep independent loop interpretations, including article-free forms.
    // Generic built-in alternatives also remain available for name resolution.
    const operand = token('ingredient'), value = token('amount'), recipe = token('recipe');
    const verb = token('verb'), conjugatedVerb = token('conjugatedVerb');
    const alternatives: Token[] = [];
    const article = token('article');
    if (operand && article) {
      alternatives.push({ text: sentence.text.slice(article.range.start - sentence.range.start,
        operand.range.end - sentence.range.start), range: { start: article.range.start, end: operand.range.end } });
    }
    candidates.push({ operation,
      ...(operand ? { ingredient: operand } : {}),
      ...(alternatives.length ? { ingredientAlternatives: alternatives } : {}),
      ...(value ? { amount: value } : {}),
      ...(recipe ? { recipe } : {}),
      ...(verb ? { verb } : {}),
      ...(conjugatedVerb ? { conjugatedVerb } : {}),
      ...(bowlOperations.has(operation) ? { bowl: { kind: 'bowl' as const, ordinal: token('bowl') ?? null } } : {}),
      ...(operation === 'pour' ? { dish: { kind: 'dish' as const, ordinal: token('dish') ?? null } } : {})
    });
    // A destination-like suffix may instead be part of an ingredient name.
    // This interpretation has an implicit bowl, not the explicit destination.
    if (operand && ['add', 'remove', 'combine', 'divide'].includes(operation) &&
        operand.range.end < sentence.range.end - 1) {
      const end = sentence.range.end - 1;
      const fullOperand = (start: number): Token => ({
        text: sentence.text.slice(start - sentence.range.start, end - sentence.range.start),
        range: { start, end }
      });
      candidates.push({ operation, ingredient: fullOperand(operand.range.start),
        ...(article ? { ingredientAlternatives: [fullOperand(article.range.start)] } : {}),
        bowl: { kind: 'bowl', ordinal: null } });
    }
  }
  return { sentence, candidates };
}
