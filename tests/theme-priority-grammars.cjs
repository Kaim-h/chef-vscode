// SPDX-License-Identifier: GPL-3.0-only
// Supplement the broad grammar smoke tests with focused, position-based checks
// and sustained tokenization of complete, reusable visual fixtures.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const cases = {
  python: {
    file: 'inventory.py',
    source: 'def count_recipes(portions):\n    return "Pancakes" + str(2)',
    checks: [[0, 'count_recipes', 'recipe'], [1, 'Pancakes', 'dry'], [1, '2', 'number']]
  },
  cpp: {
    file: 'inventory.cpp',
    source: 'static int countRecipes(int portions) { return portions * 2; }',
    checks: [[0, 'static', 'flow'], [0, 'int', 'ingredient'], [0, 'countRecipes', 'recipe'], [0, '2', 'number']]
  },
  csharp: {
    file: 'ordering.cs',
    source: 'class Kitchen {\n  public static int CountRecipes(int portions) { return portions * 2; }\n}',
    checks: [[1, 'public', 'flow'], [1, 'static', 'flow'], [1, 'int', 'ingredient'], [1, 'CountRecipes', 'recipe'], [1, '2', 'number']]
  },
  java: {
    file: 'Kitchen.java',
    source: 'class Kitchen {\n  public static int countRecipes(int portions) { return portions * 2; }\n}',
    checks: [[1, 'public', 'section'], [1, 'static', 'section'], [1, 'int', 'ingredient'], [1, 'countRecipes', 'recipe'], [1, '2', 'number'], [1, 'return', 'flow']]
  },
  yaml: {
    file: 'deployment.yaml',
    source: 'recipe: "Pancakes"\nportions: 4\n"temperature": 180\nenabled: true',
    // VS Code 1.90.2's YAML grammar exposes implicit quoted keys as ordinary
    // strings, not mapping-key scopes. Preserve string values and test this fallback.
    checks: [[0, 'recipe', 'ingredient'], [0, 'Pancakes', 'dry'], [1, 'portions', 'ingredient'], [1, '4', 'number'], [2, 'temperature', 'dry'], [2, '180', 'number']]
  },
  sql: {
    file: 'restaurant.sql',
    source: 'CREATE TABLE recipes (portions INTEGER);\nSELECT COUNT(portions) FROM recipes;',
    checks: [[0, 'CREATE', 'flow'], [0, 'INTEGER', 'ingredient'], [1, 'SELECT', 'flow'], [1, 'COUNT', 'recipe']]
  }
};

function tokenize(grammar, source, initial, colors, inspectScopes = false) {
  let state = initial;
  return source.split(/\r?\n/).map(line => {
    const before = state;
    const result = grammar.tokenizeLine2(line, before);
    state = result.ruleStack;
    const spans = [];
    for (let i = 0; i < result.tokens.length; i += 2) {
      const start = result.tokens[i];
      const end = result.tokens[i + 2] ?? line.length;
      const color = colors[(result.tokens[i + 1] >>> 15) & 0x1ff];
      spans.push({start, end, color, value: line.slice(start, end)});
    }
    // Optional scope evidence, tokenized from the same incoming line state.
    const scopes = inspectScopes ? grammar.tokenizeLine(line, before).tokens : [];
    return {line, spans, scopes};
  });
}

function assertColor(palette, language, rows, [lineIndex, word, role]) {
  const {line, spans, scopes} = rows[lineIndex];
  const start = line.indexOf(word);
  assert.ok(start >= 0, `${language}: fixture missing ${word}`);
  const end = start + word.length;
  const matches = spans.filter(t => t.start < end && t.end > start);
  const expected = palette[role].toUpperCase();
  const actual = matches.map(t => t.color);
  assert.ok(matches.length && actual.every(c => c?.toUpperCase() === expected),
    `${palette.id} ${language}:${lineIndex + 1} ${word}: expected ${role} ${expected}, ` +
    `resolved ${JSON.stringify(matches)}; scopes ${JSON.stringify(scopes.filter(t => t.startIndex < end && t.endIndex > start))}`);
}

async function checkPriorityGrammars(registry, languages, tm, palette, colors, failures) {
  const report = [];
  for (const [language, fixture] of Object.entries(cases)) {
    assert.ok(languages.has(language), `Missing priority built-in grammar: ${language}`);
    const grammar = await registry.loadGrammar(languages.get(language));
    assert.ok(grammar, `Failed to load ${language}`);
    const focused = tokenize(grammar, fixture.source, tm.INITIAL, colors, true);
    for (const check of fixture.checks) {
      try {
        assertColor(palette, language, focused, check);
      } catch (error) {
        if (!(error instanceof assert.AssertionError)) throw error;
        failures.push(error.message);
      }
    }
    const source = fs.readFileSync(path.join(__dirname, 'fixtures', 'themes', fixture.file), 'utf8');
    const rows = tokenize(grammar, source, tm.INITIAL, colors, ['cpp', 'csharp', 'java'].includes(language));
    // Check real positions in the complete visual samples, not only toy snippets.
    const targets = {
      cpp: [
        ['enum class Unit { grams', 'grams', 'number'],
        ['constexpr std::string_view label', 'std', 'utensil'],
        ['case Unit::grams:', 'Unit', 'utensil'],
        ['case Unit::grams:', 'case', 'flow'],
        ['if (item.quantity < 0', 'quantity', 'ambiguous']
      ],
      csharp: [
        ['Console.WriteLine($"Preparing', 'Preparing', 'dry'],
        ['Console.WriteLine($"Preparing', '{', 'instruction'],
        ['Console.WriteLine($"Preparing', 'line', 'ingredient'],
        ['Console.WriteLine($"Preparing', 'Quantity', 'ambiguous'],
        ['Console.WriteLine($"Preparing', '}', 'instruction']
      ],
      java: [
        ['public synchronized void reserve', 'public', 'section'],
        ['public synchronized void reserve', 'synchronized', 'section'],
        ['return stock.values()', 'return', 'flow']
      ]
    }[language] || [];
    for (const [anchor, word, role] of targets) {
      const lineIndex = rows.findIndex(row => row.line.includes(anchor));
      assert.ok(lineIndex >= 0, 'Missing visual fixture anchor: ' + anchor);
      try {
        assertColor(palette, language, rows, [lineIndex, word, role]);
      } catch (error) {
        if (!(error instanceof assert.AssertionError)) throw error;
        failures.push(error.message);
      }
    }
    const counts = new Map();
    for (const row of rows) for (const span of row.spans) {
      const weight = span.value.replace(/\s/g, '').length;
      if (!weight) continue;
      assert.ok(span.color, `${palette.id} ${language}: unresolved foreground`);
      counts.set(span.color, (counts.get(span.color) || 0) + weight);
    }
    if (counts.size < 2) failures.push(`${palette.id} ${language}: no sustained foreground variety`);
    // Descriptive only: no arbitrary target for color counts or proportions.
    report.push({language, lines: rows.length - Number(source.endsWith('\n')), colors: Object.fromEntries(counts)});
  }
  console.log(`Priority grammar coverage ${palette.id}: ${JSON.stringify(report)}`);
}

module.exports = {checkPriorityGrammars};
