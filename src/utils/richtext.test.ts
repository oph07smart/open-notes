import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml, htmlToMarkdown } from './richtext';

const roundTrip = (markdown: string): string => htmlToMarkdown(markdownToHtml(markdown));

test('headings round-trip', () => {
  assert.equal(roundTrip('# Title'), '# Title');
  assert.equal(roundTrip('## Section'), '## Section');
  assert.equal(roundTrip('### Subsection'), '### Subsection');
});

test('bold and italic round-trip', () => {
  assert.equal(roundTrip('**bold**'), '**bold**');
  assert.equal(roundTrip('*italic*'), '*italic*');
});

test('highlights round-trip', () => {
  assert.equal(roundTrip('==highlight=='), '==highlight==');
  assert.equal(roundTrip('==mint:colored=='), '==mint:colored==');
});

test('bullet and numbered lists round-trip', () => {
  assert.equal(roundTrip('- bullet'), '- bullet');
  assert.equal(roundTrip('1. first'), '1. first');
});

test('checklists round-trip', () => {
  assert.equal(roundTrip('- [ ] todo'), '- [ ] todo');
  assert.equal(roundTrip('- [x] done'), '- [x] done');
});

test('inline code and links round-trip', () => {
  assert.equal(roundTrip('`code`'), '`code`');
  assert.equal(roundTrip('[link](https://example.com)'), '[link](https://example.com)');
});

test('plain paragraphs and blank lines round-trip', () => {
  assert.equal(roundTrip('plain paragraph'), 'plain paragraph');
  assert.equal(roundTrip('first\n\nsecond'), 'first\n\nsecond');
});

test('raw HTML in notes is escaped (XSS)', () => {
  const html = markdownToHtml('<img src=x onerror=alert(1)>');
  assert.ok(!html.includes('<img'), 'raw <img> must not appear in output');
  assert.ok(html.includes('&lt;img'), 'escaped <img> expected');
  assert.equal(htmlToMarkdown(html), '<img src=x onerror=alert(1)>');
});

test('non-http links are not turned into anchors', () => {
  const html = markdownToHtml('[x](javascript:alert(1))');
  assert.ok(!html.includes('href="javascript:'), 'javascript: href must not be emitted');
});
