// SPDX-License-Identifier: GPL-3.0-only
const assert = require('node:assert/strict');
const test = require('node:test');
const { scanLines, scanParagraphs, scanSentences } = require('../src/parser/source.ts');

test('line scanning retains original LF, CRLF and CR offsets', () => {
  const source = 'a\r\nb\nc\rd\n';
  const lines = scanLines(source);
  assert.deepEqual(lines.map(line => line.text), ['a', 'b', 'c', 'd', '']);
  assert.equal(lines.map(line => source.slice(line.fullRange.start, line.fullRange.end)).join(''), source);
  for (const line of lines) assert.equal(source.slice(line.range.start, line.range.end), line.text);
});

test('paragraph boundaries ignore whitespace-only separator lines', () => {
  const source = 'Title.\r\n \t\r\nMethod.\r\nPut sugar.\r\n\r\nServes 1.';
  assert.deepEqual(scanParagraphs(source).map(p => source.slice(p.range.start, p.range.end)),
    ['Title.', 'Method.\r\nPut sugar.', 'Serves 1.']);
  assert.deepEqual(scanParagraphs(' \n\t'), []);
});

test('method sentences preserve source offsets, Unicode and unfinished input', () => {
  const source = 'Method.\r\n Put crème into\r\n the mixing bowl. Add 🧂. Stir for';
  const sentences = scanSentences(source, { start: 7, end: source.length });
  assert.deepEqual(sentences.map(s => s.text), ['Put crème into\r\n the mixing bowl.', 'Add 🧂.', 'Stir for']);
  assert.deepEqual(sentences.map(s => s.terminated), [true, true, false]);
  for (const s of sentences) assert.equal(source.slice(s.range.start, s.range.end), s.text);
  assert.deepEqual(scanSentences(' \n', { start: 0, end: 2 }), []);
  assert.throws(() => scanSentences(source, { start: -1, end: 2 }), RangeError);
});
